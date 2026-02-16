use gpui::*;

use crate::api::ApiClient;

/// Actions emitted by the login view.
pub struct LoginSuccess {
    pub access_token: String,
    pub refresh_token: String,
}

impl EventEmitter<LoginSuccess> for LoginView {}

pub struct LoginView {
    email: String,
    password: String,
    error_message: Option<SharedString>,
    is_loading: bool,
    api_base_url: String,
    email_focus: FocusHandle,
    password_focus: FocusHandle,
}

impl LoginView {
    pub fn new(cx: &mut ViewContext<Self>) -> Self {
        Self {
            email: String::new(),
            password: String::new(),
            error_message: None,
            is_loading: false,
            api_base_url: "http://localhost:5000".to_string(),
            email_focus: cx.focus_handle(),
            password_focus: cx.focus_handle(),
        }
    }

    fn attempt_login(&mut self, cx: &mut ViewContext<Self>) {
        if self.is_loading {
            return;
        }

        let email = self.email.clone();
        let password = self.password.clone();
        let base_url = self.api_base_url.clone();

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
                            cx.emit(LoginSuccess {
                                access_token: tokens.access_token,
                                refresh_token: tokens.refresh_token,
                            });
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

    /// Handle email text input changes.
    #[allow(dead_code)]
    fn on_email_input(&mut self, event: &SharedString, cx: &mut ViewContext<Self>) {
        self.email = event.to_string();
        cx.notify();
    }

    /// Handle password text input changes.
    #[allow(dead_code)]
    fn on_password_input(&mut self, event: &SharedString, cx: &mut ViewContext<Self>) {
        self.password = event.to_string();
        cx.notify();
    }

    fn render_text_field(
        &self,
        id: impl Into<ElementId>,
        placeholder: &str,
        value: &str,
        focus_handle: &FocusHandle,
        is_password: bool,
    ) -> Div {
        let display_value = if is_password && !value.is_empty() {
            "*".repeat(value.len())
        } else {
            value.to_string()
        };

        let show_placeholder = value.is_empty();
        let text = if show_placeholder {
            placeholder.to_string()
        } else {
            display_value
        };
        let text_color = if show_placeholder {
            rgb(0x9CA3AF)
        } else {
            rgb(0x111827)
        };

        div()
            .id(id)
            .track_focus(focus_handle)
            .bg(rgb(0xFFFFFF))
            .border_1()
            .border_color(rgb(0xD1D5DB))
            .rounded_md()
            .px_3()
            .py_2()
            .text_sm()
            .text_color(text_color)
            .cursor_text()
            .hover(|s| s.border_color(rgb(0x9CA3AF)))
            .when(focus_handle.is_focused(cx), |el| {
                el.border_color(rgb(0x2563EB))
                    .shadow(smallvec::smallvec![gpui::BoxShadow {
                        color: hsla(0.6, 0.95, 0.55, 0.15),
                        offset: point(px(0.0), px(0.0)),
                        blur_radius: px(0.0),
                        spread_radius: px(3.0),
                    }])
            })
            .child(text)
    }
}

impl FocusableView for LoginView {
    fn focus_handle(&self, _cx: &AppContext) -> FocusHandle {
        self.email_focus.clone()
    }
}

impl Render for LoginView {
    fn render(&mut self, cx: &mut ViewContext<Self>) -> impl IntoElement {
        let error_msg = self.error_message.clone();
        let email_focus = self.email_focus.clone();
        let password_focus = self.password_focus.clone();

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
                                        .bg(rgb(0xFEF2F2))
                                        .border_1()
                                        .border_color(rgb(0xFECACA))
                                        .rounded_md()
                                        .px_3()
                                        .py_2()
                                        .text_sm()
                                        .text_color(rgb(0xDC2626))
                                        .child(msg),
                                )
                            })
                            // Email field
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap_1()
                                    .child(
                                        div()
                                            .text_sm()
                                            .font_weight(FontWeight::MEDIUM)
                                            .text_color(rgb(0x374151))
                                            .child("Email"),
                                    )
                                    .child(self.render_text_field(
                                        "email-input",
                                        "you@example.com",
                                        &self.email.clone(),
                                        &email_focus,
                                        false,
                                    ).on_mouse_down(MouseButton::Left, cx.listener(|this, _, cx| {
                                        this.email_focus.focus(cx);
                                    }))),
                            )
                            // Password field
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap_1()
                                    .child(
                                        div()
                                            .text_sm()
                                            .font_weight(FontWeight::MEDIUM)
                                            .text_color(rgb(0x374151))
                                            .child("Password"),
                                    )
                                    .child(self.render_text_field(
                                        "password-input",
                                        "Enter your password",
                                        &self.password.clone(),
                                        &password_focus,
                                        true,
                                    ).on_mouse_down(MouseButton::Left, cx.listener(|this, _, cx| {
                                        this.password_focus.focus(cx);
                                    }))),
                            )
                            // Login button
                            .child(
                                div()
                                    .id("login-button")
                                    .flex()
                                    .items_center()
                                    .justify_center()
                                    .rounded_md()
                                    .bg(if self.is_loading {
                                        rgb(0x93C5FD)
                                    } else {
                                        rgb(0x2563EB)
                                    })
                                    .text_color(rgb(0xFFFFFF))
                                    .py_2()
                                    .px_4()
                                    .text_sm()
                                    .font_weight(FontWeight::MEDIUM)
                                    .cursor_pointer()
                                    .when(!self.is_loading, |el| {
                                        el.hover(|s| s.bg(rgb(0x1D4ED8)))
                                    })
                                    .on_mouse_down(
                                        MouseButton::Left,
                                        cx.listener(|this, _, cx| {
                                            this.attempt_login(cx);
                                        }),
                                    )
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
