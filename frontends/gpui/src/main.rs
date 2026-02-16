mod api;
mod models;
mod views;

use gpui::*;

use api::ApiClient;
use views::dashboard::{DashboardView, NavigateTo};
use views::login::{LoginSuccess, LoginView};
use views::organizations::OrganizationsView;
use views::users::UsersView;

/// The set of views the application can display.
#[derive(Debug, Clone, PartialEq)]
enum AppView {
    Login,
    Dashboard,
    Users,
    Organizations,
}

/// Holds the active child view in a type-erased manner so `EafApp` can
/// render whichever view is current.
enum ActiveView {
    Login(View<LoginView>),
    Dashboard(View<DashboardView>),
    Users(View<UsersView>),
    Organizations(View<OrganizationsView>),
}

struct EafApp {
    current_view: AppView,
    active_view: ActiveView,
    api_client: Option<ApiClient>,
}

impl EafApp {
    fn new(cx: &mut ViewContext<Self>) -> Self {
        let login_view = cx.new_view(|cx| LoginView::new(cx));

        // Listen for login success events from the login view.
        cx.subscribe(&login_view, |this: &mut Self, _view, event: &LoginSuccess, cx| {
            log::info!("Login succeeded, navigating to dashboard");
            let client = ApiClient::new("http://localhost:5000")
                .expect("Failed to create API client");
            // Store tokens in the client
            client.set_tokens(&event.access_token, &event.refresh_token);
            this.api_client = Some(client.clone());
            this.navigate_to(AppView::Dashboard, cx);
        })
        .detach();

        Self {
            current_view: AppView::Login,
            active_view: ActiveView::Login(login_view),
            api_client: None,
        }
    }

    /// Switch to a different application view, constructing the view as needed.
    fn navigate_to(&mut self, target: AppView, cx: &mut ViewContext<Self>) {
        if self.current_view == target {
            return;
        }

        match target {
            AppView::Login => {
                let login_view = cx.new_view(|cx| LoginView::new(cx));
                cx.subscribe(&login_view, |this: &mut Self, _view, event: &LoginSuccess, cx| {
                    let client = ApiClient::new("http://localhost:5000")
                        .expect("Failed to create API client");
                    client.set_tokens(&event.access_token, &event.refresh_token);
                    this.api_client = Some(client.clone());
                    this.navigate_to(AppView::Dashboard, cx);
                })
                .detach();
                self.api_client = None;
                self.active_view = ActiveView::Login(login_view);
            }
            AppView::Dashboard => {
                if let Some(client) = &self.api_client {
                    let client = client.clone();
                    let dashboard_view =
                        cx.new_view(|cx| DashboardView::new(client, cx));
                    cx.subscribe(
                        &dashboard_view,
                        |this: &mut Self, _view, event: &NavigateTo, cx| {
                            this.handle_navigation(event, cx);
                        },
                    )
                    .detach();
                    self.active_view = ActiveView::Dashboard(dashboard_view);
                }
            }
            AppView::Users => {
                if let Some(client) = &self.api_client {
                    let client = client.clone();
                    let users_view = cx.new_view(|cx| UsersView::new(client, cx));
                    cx.subscribe(
                        &users_view,
                        |this: &mut Self, _view, event: &NavigateTo, cx| {
                            this.handle_navigation(event, cx);
                        },
                    )
                    .detach();
                    self.active_view = ActiveView::Users(users_view);
                }
            }
            AppView::Organizations => {
                if let Some(client) = &self.api_client {
                    let client = client.clone();
                    let orgs_view =
                        cx.new_view(|cx| OrganizationsView::new(client, cx));
                    cx.subscribe(
                        &orgs_view,
                        |this: &mut Self, _view, event: &NavigateTo, cx| {
                            this.handle_navigation(event, cx);
                        },
                    )
                    .detach();
                    self.active_view = ActiveView::Organizations(orgs_view);
                }
            }
        }

        self.current_view = target;
        cx.notify();
    }

    /// Handle navigation events emitted by sidebar items.
    fn handle_navigation(&mut self, event: &NavigateTo, cx: &mut ViewContext<Self>) {
        match event {
            NavigateTo::Dashboard => self.navigate_to(AppView::Dashboard, cx),
            NavigateTo::Users => self.navigate_to(AppView::Users, cx),
            NavigateTo::Organizations => self.navigate_to(AppView::Organizations, cx),
            NavigateTo::Logout => {
                if let Some(client) = &self.api_client {
                    client.logout();
                }
                self.navigate_to(AppView::Login, cx);
            }
        }
    }
}

impl Render for EafApp {
    fn render(&mut self, _cx: &mut ViewContext<Self>) -> impl IntoElement {
        let child: AnyElement = match &self.active_view {
            ActiveView::Login(view) => view.clone().into_any_element(),
            ActiveView::Dashboard(view) => view.clone().into_any_element(),
            ActiveView::Users(view) => view.clone().into_any_element(),
            ActiveView::Organizations(view) => view.clone().into_any_element(),
        };

        div().size_full().bg(rgb(0xF9FAFB)).child(child)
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
