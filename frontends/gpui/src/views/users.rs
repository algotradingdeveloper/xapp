use gpui::*;

use crate::api::ApiClient;
use crate::views::dashboard::{render_sidebar, NavigateTo};

impl EventEmitter<NavigateTo> for UsersView {}

/// Summary of a user returned by the list endpoint.
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct UserSummary {
    id: String,
    email: String,
    display_name: String,
    status: String,
    mfa_enabled: Option<bool>,
    created_at: String,
}

pub struct UsersView {
    api_client: ApiClient,
    users: Vec<UserSummary>,
    is_loading: bool,
    error_message: Option<SharedString>,
    current_page: u32,
    total_pages: u32,
    total_count: u64,
}

impl UsersView {
    pub fn new(api_client: ApiClient, cx: &mut ViewContext<Self>) -> Self {
        let mut view = Self {
            api_client,
            users: Vec::new(),
            is_loading: true,
            error_message: None,
            current_page: 1,
            total_pages: 1,
            total_count: 0,
        };
        view.load_users(cx);
        view
    }

    fn load_users(&mut self, cx: &mut ViewContext<Self>) {
        self.is_loading = true;
        self.error_message = None;
        cx.notify();

        let client = self.api_client.clone();
        let page = self.current_page;

        cx.spawn(|this, mut cx| async move {
            let path = format!("/api/v1/users?page={}&pageSize=20", page);
            let result = client.get::<serde_json::Value>(&path).await;

            this.update(&mut cx, |view, cx| {
                view.is_loading = false;
                match result {
                    Ok(val) => {
                        // Parse the paginated response
                        let items = val
                            .get("data")
                            .and_then(|d| d.as_array())
                            .cloned()
                            .unwrap_or_default();

                        view.users = items
                            .into_iter()
                            .filter_map(|v| serde_json::from_value::<UserSummary>(v).ok())
                            .collect();

                        if let Some(pagination) = val.get("pagination") {
                            view.total_pages = pagination
                                .get("totalPages")
                                .and_then(|t| t.as_u64())
                                .unwrap_or(1) as u32;
                            view.total_count = pagination
                                .get("totalItems")
                                .and_then(|t| t.as_u64())
                                .unwrap_or(0);
                        }
                    }
                    Err(err) => {
                        view.error_message = Some(format!("Failed to load users: {}", err).into());
                    }
                }
                cx.notify();
            })
            .ok();
        })
        .detach();
    }

    fn next_page(&mut self, cx: &mut ViewContext<Self>) {
        if self.current_page < self.total_pages {
            self.current_page += 1;
            self.load_users(cx);
        }
    }

    fn prev_page(&mut self, cx: &mut ViewContext<Self>) {
        if self.current_page > 1 {
            self.current_page -= 1;
            self.load_users(cx);
        }
    }
}

impl Render for UsersView {
    fn render(&mut self, cx: &mut ViewContext<Self>) -> impl IntoElement {
        let error_msg = self.error_message.clone();

        div()
            .size_full()
            .flex()
            .child(render_sidebar("Users", cx))
            .child(
                div()
                    .flex_1()
                    .bg(rgb(0xF9FAFB))
                    .p_8()
                    .flex()
                    .flex_col()
                    .gap_6()
                    // Header
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_between()
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap_1()
                                    .child(
                                        div()
                                            .text_xl()
                                            .font_weight(FontWeight::BOLD)
                                            .text_color(rgb(0x111827))
                                            .child("Users"),
                                    )
                                    .child(
                                        div()
                                            .text_sm()
                                            .text_color(rgb(0x6B7280))
                                            .child(format!("{} users total", self.total_count)),
                                    ),
                            ),
                    )
                    // Error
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
                    // Loading
                    .when(self.is_loading, |el| {
                        el.child(
                            div()
                                .text_sm()
                                .text_color(rgb(0x6B7280))
                                .child("Loading users..."),
                        )
                    })
                    // Table
                    .when(!self.is_loading && !self.users.is_empty(), |el| {
                        el.child(
                            div()
                                .bg(rgb(0xFFFFFF))
                                .border_1()
                                .border_color(rgb(0xE5E7EB))
                                .rounded_lg()
                                .overflow_hidden()
                                // Table header
                                .child(
                                    div()
                                        .flex()
                                        .px_4()
                                        .py_3()
                                        .bg(rgb(0xF9FAFB))
                                        .border_b_1()
                                        .border_color(rgb(0xE5E7EB))
                                        .text_xs()
                                        .font_weight(FontWeight::SEMIBOLD)
                                        .text_color(rgb(0x6B7280))
                                        .child(div().flex_1().child("NAME"))
                                        .child(div().w(px(200.0)).child("EMAIL"))
                                        .child(div().w(px(100.0)).child("STATUS"))
                                        .child(div().w(px(80.0)).child("MFA")),
                                )
                                // Table rows
                                .children(self.users.iter().map(|user| {
                                    let status_color = match user.status.as_str() {
                                        "active" => rgb(0x059669),
                                        "inactive" => rgb(0x6B7280),
                                        "suspended" => rgb(0xDC2626),
                                        _ => rgb(0x6B7280),
                                    };
                                    let status_bg = match user.status.as_str() {
                                        "active" => rgb(0xECFDF5),
                                        "inactive" => rgb(0xF3F4F6),
                                        "suspended" => rgb(0xFEF2F2),
                                        _ => rgb(0xF3F4F6),
                                    };
                                    let mfa_text = if user.mfa_enabled.unwrap_or(false) {
                                        "On"
                                    } else {
                                        "Off"
                                    };

                                    div()
                                        .flex()
                                        .items_center()
                                        .px_4()
                                        .py_3()
                                        .border_b_1()
                                        .border_color(rgb(0xF3F4F6))
                                        .text_sm()
                                        .hover(|s| s.bg(rgb(0xF9FAFB)))
                                        .child(
                                            div()
                                                .flex_1()
                                                .font_weight(FontWeight::MEDIUM)
                                                .text_color(rgb(0x111827))
                                                .child(user.display_name.clone()),
                                        )
                                        .child(
                                            div()
                                                .w(px(200.0))
                                                .text_color(rgb(0x6B7280))
                                                .child(user.email.clone()),
                                        )
                                        .child(
                                            div().w(px(100.0)).child(
                                                div()
                                                    .rounded_full()
                                                    .px_2()
                                                    .py_0p5()
                                                    .text_xs()
                                                    .font_weight(FontWeight::MEDIUM)
                                                    .bg(status_bg)
                                                    .text_color(status_color)
                                                    .child(user.status.clone()),
                                            ),
                                        )
                                        .child(
                                            div()
                                                .w(px(80.0))
                                                .text_color(rgb(0x6B7280))
                                                .child(mfa_text),
                                        )
                                })),
                        )
                    })
                    // Empty state
                    .when(!self.is_loading && self.users.is_empty() && self.error_message.is_none(), |el| {
                        el.child(
                            div()
                                .flex()
                                .flex_col()
                                .items_center()
                                .justify_center()
                                .py_12()
                                .child(
                                    div()
                                        .text_base()
                                        .font_weight(FontWeight::MEDIUM)
                                        .text_color(rgb(0x6B7280))
                                        .child("No users found"),
                                ),
                        )
                    })
                    // Pagination
                    .when(self.total_pages > 1, |el| {
                        el.child(
                            div()
                                .flex()
                                .items_center()
                                .justify_between()
                                .child(
                                    div()
                                        .text_sm()
                                        .text_color(rgb(0x6B7280))
                                        .child(format!(
                                            "Page {} of {}",
                                            self.current_page, self.total_pages
                                        )),
                                )
                                .child(
                                    div()
                                        .flex()
                                        .gap_2()
                                        .child(
                                            pagination_button(
                                                "users-prev",
                                                "Previous",
                                                self.current_page > 1,
                                                cx,
                                                |this: &mut UsersView, cx| this.prev_page(cx),
                                            ),
                                        )
                                        .child(
                                            pagination_button(
                                                "users-next",
                                                "Next",
                                                self.current_page < self.total_pages,
                                                cx,
                                                |this: &mut UsersView, cx| this.next_page(cx),
                                            ),
                                        ),
                                ),
                        )
                    }),
            )
    }
}

fn pagination_button<V: 'static>(
    id: &'static str,
    label: &'static str,
    enabled: bool,
    cx: &mut ViewContext<V>,
    handler: impl Fn(&mut V, &mut ViewContext<V>) + 'static,
) -> Div {
    let bg = if enabled { rgb(0xFFFFFF) } else { rgb(0xF3F4F6) };
    let text_color = if enabled { rgb(0x374151) } else { rgb(0x9CA3AF) };

    let mut el = div()
        .id(id)
        .rounded_md()
        .border_1()
        .border_color(rgb(0xD1D5DB))
        .px_3()
        .py_1()
        .text_sm()
        .bg(bg)
        .text_color(text_color);

    if enabled {
        el = el
            .cursor_pointer()
            .hover(|s| s.bg(rgb(0xF9FAFB)))
            .on_mouse_down(MouseButton::Left, cx.listener(move |this, _, cx| {
                handler(this, cx);
            }));
    }

    el.child(label)
}
