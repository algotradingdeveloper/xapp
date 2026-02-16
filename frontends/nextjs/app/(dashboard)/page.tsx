"use client";

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Spinner,
  useAuthStore,
  useApiQuery,
  type PagedResponse,
  type User,
  type Organization,
  type Team,
  type Device,
} from "@eaf/react-ui-kit";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const { data: usersData, isLoading: usersLoading } =
    useApiQuery<PagedResponse<User>>(["dashboard-users"], "/api/v1/users?page=1&pageSize=1");

  const { data: orgsData, isLoading: orgsLoading } =
    useApiQuery<PagedResponse<Organization>>(["dashboard-orgs"], "/api/v1/organizations?page=1&pageSize=1");

  const { data: teamsData, isLoading: teamsLoading } =
    useApiQuery<PagedResponse<Team>>(["dashboard-teams"], "/api/v1/teams?page=1&pageSize=1");

  const { data: devicesData, isLoading: devicesLoading } =
    useApiQuery<PagedResponse<Device>>(["dashboard-devices"], "/api/v1/devices?page=1&pageSize=1");

  const anyLoading = usersLoading || orgsLoading || teamsLoading || devicesLoading;

  const stats = [
    {
      label: "Total Users",
      value: usersData?.totalCount ?? "--",
      description: "Across all organizations",
    },
    {
      label: "Organizations",
      value: orgsData?.totalCount ?? "--",
      description: "Active tenants",
    },
    {
      label: "Teams",
      value: teamsData?.totalCount ?? "--",
      description: "Active teams",
    },
    {
      label: "Devices",
      value: devicesData?.totalCount ?? "--",
      description: "Registered devices",
    },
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
              {anyLoading ? (
                <Spinner size="sm" />
              ) : (
                <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
              )}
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
