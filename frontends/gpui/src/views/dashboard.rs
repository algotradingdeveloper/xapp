use gpui::*;

use crate::api::ApiClient;

/// Navigation event emitted when a sidebar item is clicked.
#[derive(Clone, Debug)]
pub enum NavigateTo {
    Dashboard,
    Users,
    Organizations,
    Logout,
}

impl EventEmitter<NavigateTo> for DashboardView {}

pub struct DashboardView {
    title: SharedString,
    api_client: ApiClient,
    user_count: Option<String>,
    org_count: Option<String>,
    team_count: Option<String>,
    api_key_count: Option<String>,
    is_loading: bool,
}

impl DashboardView {
    pub fn new(api_client: ApiClient, cx: &mut ViewContext<Self>) -> Self {
        let mut view = Self {
            title: "Dashboard".into(),
            api_client,
            user_count: None,
            org_count: None,
            team_count: None,
            api_key_count: None,
            is_loading: true,
        };
        view.load_stats(cx);
        view
    }

    fn load_stats(&mut self, cx: &mut ViewContext<Self>) {
        self.is_loading = true;
        cx.notify();

        let client = self.api_client.clone();
        cx.spawn(|this, mut cx| async move {
            // Fetch counts in parallel using simple list requests
            let users = client
                .get::<serde_json::Value>("/api/v1/users?pageSize=1")
                .await;
            let orgs = client
                .get::<serde_json::Value>("/api/v1/organizations?pageSize=1")
                .await;
            let teams = client
                .get::<serde_json::Value>("/api/v1/teams?pageSize=1")
                .await;
            let api_keys = client
                .get::<serde_json::Value>("/api/v1/api-keys?pageSize=1")
                .await;

            this.update(&mut cx, |view, cx| {
                view.is_loading = false;

                view.user_count = Some(extract_total_count(&users));
                view.org_count = Some(extract_total_count(&orgs));
                view.team_count = Some(extract_total_count(&teams));
                view.api_key_count = Some(extract_total_count(&api_keys));

                cx.notify();
            })
            .ok();
        })
        .detach();
    }
}

/// Extract totalItems from a paginated API response value.
fn extract_total_count(result: &Result<serde_json::Value, anyhow::Error>) -> String {
    match result {
        Ok(val) => val
            .get("pagination")
            .and_then(|p| p.get("totalItems"))
            .and_then(|t| t.as_u64())
            .map(|n| n.to_string())
            .unwrap_or_else(|| "--".to_string()),
        Err(_) => "--".to_string(),
    }
}

impl Render for DashboardView {
    fn render(&mut self, cx: &mut ViewContext<Self>) -> impl IntoElement {
        let user_count = self.user_count.clone().unwrap_or_else(|| "--".to_string());
        let org_count = self.org_count.clone().unwrap_or_else(|| "--".to_string());
        let team_count = self.team_count.clone().unwrap_or_else(|| "--".to_string());
        let api_key_count = self.api_key_count.clone().unwrap_or_else(|| "--".to_string());

        div()
            .size_full()
            .flex()
            .child(
                // Sidebar
                render_sidebar("Dashboard", cx),
            )
            .child(
                // Main content
                div()
                    .flex_1()
                    .bg(rgb(0xF9FAFB))
                    .p_8()
                    .flex()
                    .flex_col()
                    .gap_6()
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
                                    .child(self.title.clone()),
                            )
                            .child(
                                div()
                                    .text_sm()
                                    .text_color(rgb(0x6B7280))
                                    .child("Welcome to your platform overview."),
                            ),
                    )
                    .child(
                        // Stats grid
                        div()
                            .flex()
                            .gap_4()
                            .child(stat_card("Total Users", &user_count))
                            .child(stat_card("Organizations", &org_count))
                            .child(stat_card("Teams", &team_count))
                            .child(stat_card("API Keys", &api_key_count)),
                    )
                    .when(self.is_loading, |el| {
                        el.child(
                            div()
                                .text_sm()
                                .text_color(rgb(0x6B7280))
                                .child("Loading statistics..."),
                        )
                    }),
            )
    }
}

/// Render the shared sidebar with navigation items.
/// The `active_label` determines which item is visually highlighted.
pub fn render_sidebar<V: EventEmitter<NavigateTo> + 'static>(
    active_label: &str,
    cx: &mut ViewContext<V>,
) -> Div {
    div()
        .w(px(220.0))
        .h_full()
        .bg(rgb(0xFFFFFF))
        .border_r_1()
        .border_color(rgb(0xE5E7EB))
        .flex()
        .flex_col()
        .justify_between()
        .child(
            div()
                .flex()
                .flex_col()
                .child(
                    // Logo area
                    div()
                        .px_4()
                        .py_3()
                        .border_b_1()
                        .border_color(rgb(0xE5E7EB))
                        .child(
                            div()
                                .text_base()
                                .font_weight(FontWeight::BOLD)
                                .text_color(rgb(0x111827))
                                .child("EAF Desktop"),
                        ),
                )
                .child(
                    // Navigation
                    div()
                        .p_2()
                        .flex()
                        .flex_col()
                        .gap_1()
                        .child(
                            nav_item_interactive::<V>(
                                "nav-dashboard",
                                "Dashboard",
                                active_label == "Dashboard",
                                NavigateTo::Dashboard,
                                cx,
                            ),
                        )
                        .child(
                            nav_item_interactive::<V>(
                                "nav-users",
                                "Users",
                                active_label == "Users",
                                NavigateTo::Users,
                                cx,
                            ),
                        )
                        .child(
                            nav_item_interactive::<V>(
                                "nav-organizations",
                                "Organizations",
                                active_label == "Organizations",
                                NavigateTo::Organizations,
                                cx,
                            ),
                        ),
                ),
        )
        .child(
            // Logout button at bottom
            div()
                .p_2()
                .border_t_1()
                .border_color(rgb(0xE5E7EB))
                .child(
                    div()
                        .id("nav-logout")
                        .rounded_md()
                        .px_3()
                        .py_2()
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(rgb(0xDC2626))
                        .cursor_pointer()
                        .hover(|s| s.bg(rgb(0xFEF2F2)))
                        .on_mouse_down(
                            MouseButton::Left,
                            cx.listener(|_, _, cx| {
                                cx.emit(NavigateTo::Logout);
                            }),
                        )
                        .child("Sign Out"),
                ),
        )
}

fn nav_item_interactive<V: EventEmitter<NavigateTo> + 'static>(
    id: &'static str,
    label: &'static str,
    active: bool,
    target: NavigateTo,
    cx: &mut ViewContext<V>,
) -> Div {
    let bg = if active { rgb(0xEFF6FF) } else { rgb(0xFFFFFF) };
    let text_color = if active { rgb(0x1D4ED8) } else { rgb(0x374151) };

    div()
        .id(id)
        .rounded_md()
        .px_3()
        .py_2()
        .text_sm()
        .font_weight(FontWeight::MEDIUM)
        .bg(bg)
        .text_color(text_color)
        .cursor_pointer()
        .hover(|s| s.bg(rgb(0xF3F4F6)))
        .on_mouse_down(MouseButton::Left, cx.listener(move |_, _, cx| {
            cx.emit(target.clone());
        }))
        .child(label)
}

fn stat_card(label: &str, value: &str) -> Div {
    div()
        .flex_1()
        .bg(rgb(0xFFFFFF))
        .border_1()
        .border_color(rgb(0xE5E7EB))
        .rounded_lg()
        .p_4()
        .flex()
        .flex_col()
        .gap_1()
        .child(
            div()
                .text_sm()
                .font_weight(FontWeight::MEDIUM)
                .text_color(rgb(0x6B7280))
                .child(label.to_string()),
        )
        .child(
            div()
                .text_2xl()
                .font_weight(FontWeight::BOLD)
                .text_color(rgb(0x111827))
                .child(value.to_string()),
        )
}
