use gpui::*;

pub struct DashboardView {
    title: SharedString,
}

impl DashboardView {
    pub fn new(_cx: &mut ViewContext<Self>) -> Self {
        Self {
            title: "Dashboard".into(),
        }
    }
}

impl Render for DashboardView {
    fn render(&mut self, _cx: &mut ViewContext<Self>) -> impl IntoElement {
        div()
            .size_full()
            .flex()
            .child(
                // Sidebar
                div()
                    .w(px(220.0))
                    .h_full()
                    .bg(rgb(0xFFFFFF))
                    .border_r_1()
                    .border_color(rgb(0xE5E7EB))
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
                            .child(nav_item("Dashboard", true))
                            .child(nav_item("Users", false))
                            .child(nav_item("Organizations", false)),
                    ),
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
                            .child(stat_card("Total Users", "--"))
                            .child(stat_card("Organizations", "--"))
                            .child(stat_card("Teams", "--"))
                            .child(stat_card("API Keys", "--")),
                    ),
            )
    }
}

fn nav_item(label: &str, active: bool) -> impl IntoElement {
    let bg = if active { rgb(0xEFF6FF) } else { rgb(0xFFFFFF) };
    let text_color = if active { rgb(0x1D4ED8) } else { rgb(0x374151) };

    div()
        .rounded_md()
        .px_3()
        .py_2()
        .text_sm()
        .font_weight(FontWeight::MEDIUM)
        .bg(bg)
        .text_color(text_color)
        .cursor_pointer()
        .hover(|s| s.bg(rgb(0xF3F4F6)))
        .child(label.to_string())
}

fn stat_card(label: &str, value: &str) -> impl IntoElement {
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
