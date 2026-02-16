import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  useAuthStore,
} from "@eaf/react-ui-kit";

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const stats = [
    { label: "Total Users", value: "--", description: "Across all organizations" },
    { label: "Organizations", value: "--", description: "Active tenants" },
    { label: "Teams", value: "--", description: "Active teams" },
    { label: "API Keys", value: "--", description: "Active keys" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.firstName || "User"}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Here is an overview of your platform.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
              <p className="mt-1 text-xs text-gray-500">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">
            No recent activity to display. Activity will appear here once the
            system is connected to the API backend.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
