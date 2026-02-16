use gpui::*;

use crate::api::ApiClient;

pub struct LoginView {
    email: SharedString,
    password: SharedString,
    error_message: Option<SharedString>,
    is_loading: bool,
    api_base_url: SharedString,
}

impl LoginView {
    pub fn new(_cx: &mut ViewContext<Self>) -> Self {
        Self {
            email: SharedString::default(),
            password: SharedString::default(),
            error_message: None,
            is_loading: false,
            api_base_url: "http://localhost:5000".into(),
        }
    }

    fn attempt_login(&mut self, cx: &mut ViewContext<Self>) {
        if self.is_loading {
            return;
        }

        let email = self.email.to_string();
        let password = self.password.to_string();
        let base_url = self.api_base_url.to_string();

        if email.is_empty() || password.is_empty() {
            self.error_message = Some("Email and password are required.".into());
            cx.notify();
            return;
        }

        self.is_loading = true;
        self.error_message = None;
        cx.notify();

        cx.spawn(|this, mut cx| async move {
            let result = async {
                let client = ApiClient::new(&base_url)?;
                let tokens = client.login(&email, &password).await?;
                Ok::<_, anyhow::Error>(tokens)
            }
            .await;

            this.update(&mut cx, |view, cx| {
                view.is_loading = false;
                match result {
                    Ok(tokens) => {
                        if tokens.mfa_required {
                            view.error_message = Some("MFA verification required.".into());
                        } else {
                            view.error_message = None;
                            log::info!("Login successful");
                            // TODO: Navigate to dashboard
                        }
                    }
                    Err(err) => {
                        view.error_message = Some(format!("{}", err).into());
                    }
                }
                cx.notify();
            })
            .ok();
        })
        .detach();
    }
}

impl Render for LoginView {
    fn render(&mut self, cx: &mut ViewContext<Self>) -> impl IntoElement {
        let error_msg = self.error_message.clone();

        div()
            .size_full()
            .flex()
            .items_center()
            .justify_center()
            .bg(rgb(0xF9FAFB))
            .child(
                div()
                    .w(px(380.0))
                    .flex()
                    .flex_col()
                    .gap_6()
                    .child(
                        // Header
                        div()
                            .flex()
                            .flex_col()
                            .items_center()
                            .gap_1()
                            .child(
                                div()
                                    .text_3xl()
                                    .font_weight(FontWeight::BOLD)
                                    .text_color(rgb(0x111827))
                                    .child("EAF"),
                            )
                            .child(
                                div()
                                    .text_sm()
                                    .text_color(rgb(0x6B7280))
                                    .child("Enterprise Application Framework"),
                            ),
                    )
                    .child(
                        // Card
                        div()
                            .bg(rgb(0xFFFFFF))
                            .border_1()
                            .border_color(rgb(0xE5E7EB))
                            .rounded_lg()
                            .p_6()
                            .shadow_md()
                            .flex()
                            .flex_col()
                            .gap_4()
                            // Title
                            .child(
                                div().flex().flex_col().gap_1().child(
                                    div()
                                        .text_base()
                                        .font_weight(FontWeight::SEMIBOLD)
                                        .text_color(rgb(0x111827))
                                        .child("Sign in to your account"),
                                ),
                            )
                            // Error message
                            .when_some(error_msg, |el, msg| {
                                el.child(
                                    div()
                                        .text_sm()
                                        .text_color(rgb(0xDC2626))
                                        .child(msg),
                                )
                            })
                            // Placeholder fields info
                            .child(
                                div()
                                    .text_sm()
                                    .text_color(rgb(0x6B7280))
                                    .child("Use the API client to connect to EAF backend."),
                            )
                            // Login button
                            .child(
                                div()
                                    .id("login-button")
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .rounded_md()
                                    .bg(rgb(0x2563EB))
                                    .text_color(rgb(0xFFFFFF))
                                    .py_2()
                                    .px_4()
                                    .text_sm()
                                    .font_weight(FontWeight::MEDIUM)
                                    .cursor_pointer()
                                    .hover(|s| s.bg(rgb(0x1D4ED8)))
                                    .on_mouse_down(MouseButton::Left, cx.listener(|this, _, cx| {
                                        this.attempt_login(cx);
                                    }))
                                    .child(if self.is_loading {
                                        "Signing in..."
                                    } else {
                                        "Sign In"
                                    }),
                            ),
                    ),
            )
    }
}
