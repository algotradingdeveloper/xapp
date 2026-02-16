mod api;
mod models;
mod views;

use gpui::*;
use views::login::LoginView;

struct EafApp {
    login_view: View<LoginView>,
}

impl EafApp {
    fn new(cx: &mut ViewContext<Self>) -> Self {
        let login_view = cx.new_view(|cx| LoginView::new(cx));
        Self { login_view }
    }
}

impl Render for EafApp {
    fn render(&mut self, _cx: &mut ViewContext<Self>) -> impl IntoElement {
        div()
            .size_full()
            .bg(rgb(0xF9FAFB))
            .child(self.login_view.clone())
    }
}

fn main() {
    env_logger::init();

    App::new().run(|cx: &mut AppContext| {
        let bounds = Bounds::centered(None, size(px(1200.0), px(800.0)), cx);
        cx.open_window(
            WindowOptions {
                window_bounds: Some(WindowBounds::Windowed(bounds)),
                titlebar: Some(TitlebarOptions {
                    title: Some("EAF Desktop".into()),
                    ..Default::default()
                }),
                ..Default::default()
            },
            |cx| cx.new_view(|cx| EafApp::new(cx)),
        )
        .expect("Failed to open window");
    });
}
