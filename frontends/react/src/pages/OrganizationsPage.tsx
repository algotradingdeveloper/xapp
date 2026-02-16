import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Badge,
  Button,
  Spinner,
  useApiQuery,
  type PagedResponse,
  type Organization,
} from "@eaf/react-ui-kit";

export function OrganizationsPage() {
  const { data, isLoading, error } = useApiQuery<PagedResponse<Organization>>(
    ["organizations"],
    "/api/v1/organizations?page=1&pageSize=25"
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Organizations</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage organizations and their subscription tiers.
          </p>
        </div>
        <Button>Add Organization</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Organizations</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          )}

          {error && (
            <p className="py-8 text-center text-sm text-red-600">
              Failed to load organizations. Please try again.
            </p>
          )}

          {data && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Max Users</TableHead>
                  <TableHead>Max Teams</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500">
                      No organizations found.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.items.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell className="font-medium">
                        {org.displayName}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {org.slug}
                      </TableCell>
                      <TableCell>
                        <Badge>{org.subscriptionTier}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={org.isActive ? "success" : "secondary"}>
                          {org.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>{org.maxUsers}</TableCell>
                      <TableCell>{org.maxTeams}</TableCell>
                      <TableCell className="text-gray-500">
                        {new Date(org.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
              <p>
                Showing {data.items.length} of {data.totalCount} organizations
              </p>
              <p>
                Page {data.page} of {data.totalPages}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
