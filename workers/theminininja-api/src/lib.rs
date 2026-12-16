//! Cloudflare Worker (`workers-rs`) handling contact form submissions for
//! `theminininja.dev` at `POST /api/contact`.
//!
//! Validates and normalizes incoming JSON payloads, short-circuits filled
//! honeypot submissions with `204 No Content`, rejects malformed inputs with
//! `400 Bad Request`, and dispatches valid messages via the `EMAIL` binding.

#![allow(clippy::future_not_send)]

use http::{Response, StatusCode};
use serde::Deserialize;
use worker::email::SendEmailBuilder;
use worker::{Context, Env, Method, Request, Result, event};

const ALLOWED_TOPICS: [&str; 5] = ["hello", "devops", "engineering", "consulting", "other"];
const TO_ADDRESS: &str = "dennis@theminininja.dev";
const FROM_ADDRESS: &str = "noreply@theminininja.dev";

/// Raw JSON payload accepted by `POST /api/contact`.
///
/// All fields are optional during deserialization so malformed or partial
/// payloads can be validated cleanly in [`evaluate_contact`].
#[derive(Debug, Deserialize)]
pub struct ContactPayload {
    /// Sender display name.
    pub name: Option<String>,
    /// Sender return email address.
    pub email: Option<String>,
    /// Selected channel topic (normalized against [`ALLOWED_TOPICS`]).
    pub topic: Option<String>,
    /// Message body submitted by the sender.
    pub message: Option<String>,
    /// Honeypot field; non-empty trimmed values trigger [`ContactDecision::HoneypotTriggered`].
    pub website: Option<String>,
}

/// Trimmed and validated contact submission ready for email delivery.
#[derive(Debug, PartialEq, Eq)]
pub struct ValidatedContact {
    /// Trimmed sender name (1–120 characters, no control characters).
    pub name: String,
    /// Trimmed sender email address (up to 254 characters).
    pub email: String,
    /// Normalized topic from [`ALLOWED_TOPICS`] (defaults to `"hello"` or falls back to `"other"`).
    pub topic: String,
    /// Trimmed message body (1–5000 characters).
    pub message: String,
}

/// Outcome of evaluating a [`ContactPayload`] before sending email.
#[derive(Debug, PartialEq, Eq)]
pub enum ContactDecision {
    /// The `website` honeypot contained non-whitespace text; drop silently with `204 No Content`.
    HoneypotTriggered,
    /// Payload passed validation and normalization.
    Valid(ValidatedContact),
    /// Payload failed required field, format, control-character, or length checks.
    Invalid,
}

fn has_control_chars(value: &str) -> bool {
    value.chars().any(char::is_control)
}

fn is_plausible_email(email: &str) -> bool {
    if has_control_chars(email) || email.chars().any(char::is_whitespace) {
        return false;
    }

    let Some((local, domain)) = email.split_once('@') else {
        return false;
    };

    !local.is_empty()
        && !domain.is_empty()
        && !domain.contains('@')
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
}

fn normalize_topic(raw: Option<&str>) -> String {
    let candidate = raw.unwrap_or("hello").trim().to_ascii_lowercase();
    if candidate.is_empty() {
        "hello".to_string()
    } else if ALLOWED_TOPICS.contains(&candidate.as_str()) {
        candidate
    } else {
        "other".to_string()
    }
}

/// Evaluates a [`ContactPayload`] and returns the corresponding [`ContactDecision`].
///
/// Checks the honeypot first, rejects control characters on raw single-line fields,
/// trims string fields, normalizes the topic, validates basic email structure,
/// and enforces maximum character lengths.
#[must_use]
pub fn evaluate_contact(payload: ContactPayload) -> ContactDecision {
    if let Some(ref hp) = payload.website
        && !hp.trim().is_empty()
    {
        return ContactDecision::HoneypotTriggered;
    }

    if let Some(ref raw_topic) = payload.topic
        && has_control_chars(raw_topic)
    {
        return ContactDecision::Invalid;
    }

    let name = payload.name.unwrap_or_default().trim().to_string();
    let email = payload.email.unwrap_or_default().trim().to_string();
    let topic = normalize_topic(payload.topic.as_deref());
    let message = payload.message.unwrap_or_default().trim().to_string();

    if name.is_empty() || email.is_empty() || message.is_empty() || !is_plausible_email(&email) {
        return ContactDecision::Invalid;
    }

    // Reject control characters (including CR/LF) in single-line fields to prevent header injection.
    if has_control_chars(&name) || has_control_chars(&topic) {
        return ContactDecision::Invalid;
    }

    if name.chars().count() > 120
        || email.chars().count() > 254
        || topic.chars().count() > 64
        || message.chars().count() > 5000
    {
        return ContactDecision::Invalid;
    }

    ContactDecision::Valid(ValidatedContact {
        name,
        email,
        topic,
        message,
    })
}

fn format_email_body(contact: &ValidatedContact) -> String {
    format!(
        "Topic: {}\nFrom Name: {}\nFrom Email: {}\n\nMessage:\n{}\n",
        contact.topic, contact.name, contact.email, contact.message
    )
}

fn empty_response(status: StatusCode) -> Result<Response<worker::Body>> {
    Response::builder()
        .status(status)
        .body(worker::Body::empty())
        .map_err(|e| worker::Error::RustError(e.to_string()))
}

async fn send_contact_email(env: &Env, contact: &ValidatedContact) -> std::result::Result<(), ()> {
    let mailer = env.send_email("EMAIL").map_err(|_| ())?;
    let subject = format!("[theminininja.dev] {}: {}", contact.topic, contact.name);
    let body = format_email_body(contact);

    let email = SendEmailBuilder::builder(FROM_ADDRESS, TO_ADDRESS, &subject)
        .text(&body)
        .build();
    mailer.send_with_builder(&email).await.map_err(|_| ())?;
    Ok(())
}

/// Cloudflare Workers HTTP fetch entrypoint.
///
/// Handles `POST /api/contact` and returns `404 Not Found` for any other route
/// or HTTP method.
#[event(fetch)]
async fn fetch(mut req: Request, env: Env, _ctx: Context) -> Result<Response<worker::Body>> {
    if req.method() == Method::Post && req.path() == "/api/contact" {
        let payload: ContactPayload = match req.json().await {
            Ok(data) => data,
            Err(_) => return empty_response(StatusCode::BAD_REQUEST),
        };

        return match evaluate_contact(payload) {
            ContactDecision::HoneypotTriggered => empty_response(StatusCode::NO_CONTENT),
            ContactDecision::Invalid => empty_response(StatusCode::BAD_REQUEST),
            ContactDecision::Valid(contact) => match send_contact_email(&env, &contact).await {
                Ok(()) => empty_response(StatusCode::NO_CONTENT),
                Err(()) => empty_response(StatusCode::BAD_GATEWAY),
            },
        };
    }

    empty_response(StatusCode::NOT_FOUND)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_payload_passes_and_trims() {
        let payload = ContactPayload {
            name: Some("  Player 1 ".to_string()),
            email: Some(" player1@example.com ".to_string()),
            topic: Some(" devops ".to_string()),
            message: Some(" Hello from the terminal! ".to_string()),
            website: Some("   ".to_string()),
        };

        assert_eq!(
            evaluate_contact(payload),
            ContactDecision::Valid(ValidatedContact {
                name: "Player 1".to_string(),
                email: "player1@example.com".to_string(),
                topic: "devops".to_string(),
                message: "Hello from the terminal!".to_string(),
            })
        );
    }

    #[test]
    fn missing_or_blank_topic_defaults_to_hello_and_normalizes_case() {
        let missing_topic = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: None,
            message: Some("Default topic".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(missing_topic),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "hello".to_string(),
                message: "Default topic".to_string(),
            })
        );

        let blank_topic = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("   ".to_string()),
            message: Some("Blank topic".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(blank_topic),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "hello".to_string(),
                message: "Blank topic".to_string(),
            })
        );

        let upper_topic = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("  ENGINEERING ".to_string()),
            message: Some("Case check".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(upper_topic),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "engineering".to_string(),
                message: "Case check".to_string(),
            })
        );
    }

    #[test]
    fn other_and_unrecognized_topics_normalize_cleanly() {
        let other_payload = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some(" other ".to_string()),
            message: Some("Something else".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(other_payload),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "other".to_string(),
                message: "Something else".to_string(),
            })
        );

        let custom_payload = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("custom-topic".to_string()),
            message: Some("Fallback test".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(custom_payload),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "other".to_string(),
                message: "Fallback test".to_string(),
            })
        );
    }

    #[test]
    fn filled_honeypot_triggers_silent_drop() {
        let payload = ContactPayload {
            name: Some("Bot".to_string()),
            email: Some("bot@spam.example".to_string()),
            topic: Some("hello".to_string()),
            message: Some("Buy cheap stuff".to_string()),
            website: Some("https://spam.example".to_string()),
        };

        assert_eq!(
            evaluate_contact(payload),
            ContactDecision::HoneypotTriggered
        );
    }

    #[test]
    fn missing_or_malformed_fields_and_crlf_return_invalid() {
        let whitespace_name = ContactPayload {
            name: Some("   ".to_string()),
            email: Some("user@example.com".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(whitespace_name), ContactDecision::Invalid);

        let missing_message = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: None,
            message: Some("   ".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(missing_message), ContactDecision::Invalid);

        let crlf_name = ContactPayload {
            name: Some("Dennis\r\nBcc: victim@example.com".to_string()),
            email: Some("user@example.com".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(crlf_name), ContactDecision::Invalid);

        let crlf_topic = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("hello\x00world".to_string()),
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(crlf_topic), ContactDecision::Invalid);

        let email_with_space = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user name@example.com".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(email_with_space), ContactDecision::Invalid);

        let email_with_extra_at = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@foo@example.com".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(email_with_extra_at),
            ContactDecision::Invalid
        );

        let email_leading_dot_domain = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@.example.com".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(email_leading_dot_domain),
            ContactDecision::Invalid
        );

        let email_trailing_dot_domain = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com.".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(email_trailing_dot_domain),
            ContactDecision::Invalid
        );

        let bad_email = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("not-an-email".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(bad_email), ContactDecision::Invalid);

        let domain_without_dot = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@localhost".to_string()),
            topic: None,
            message: Some("Hi".to_string()),
            website: None,
        };
        assert_eq!(
            evaluate_contact(domain_without_dot),
            ContactDecision::Invalid
        );
    }

    #[test]
    fn field_length_boundaries_behave_as_expected() {
        let max_name = ContactPayload {
            name: Some("a".repeat(120)),
            email: Some("user@example.com".to_string()),
            topic: Some("hello".to_string()),
            message: Some("Ok".to_string()),
            website: None,
        };
        assert!(matches!(
            evaluate_contact(max_name),
            ContactDecision::Valid(_)
        ));

        let too_long_name = ContactPayload {
            name: Some("a".repeat(121)),
            email: Some("user@example.com".to_string()),
            topic: Some("hello".to_string()),
            message: Some("Ok".to_string()),
            website: None,
        };
        assert_eq!(evaluate_contact(too_long_name), ContactDecision::Invalid);

        let max_valid = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("hello".to_string()),
            message: Some("x".repeat(5000)),
            website: None,
        };
        assert_eq!(
            evaluate_contact(max_valid),
            ContactDecision::Valid(ValidatedContact {
                name: "Dennis".to_string(),
                email: "user@example.com".to_string(),
                topic: "hello".to_string(),
                message: "x".repeat(5000),
            })
        );

        let too_long = ContactPayload {
            name: Some("Dennis".to_string()),
            email: Some("user@example.com".to_string()),
            topic: Some("hello".to_string()),
            message: Some("x".repeat(5001)),
            website: None,
        };

        assert_eq!(evaluate_contact(too_long), ContactDecision::Invalid);
    }

    #[test]
    fn format_email_body_includes_all_fields() {
        let contact = ValidatedContact {
            name: "Jean-Luc Picard".to_string(),
            email: "jlpicard@example.com".to_string(),
            topic: "hello".to_string(),
            message: "Make it so.".to_string(),
        };

        assert_eq!(
            format_email_body(&contact),
            "Topic: hello\nFrom Name: Jean-Luc Picard\nFrom Email: jlpicard@example.com\n\nMessage:\nMake it so.\n"
        );
    }
}
