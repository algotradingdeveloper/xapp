"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
  Input,
  Spinner,
  SearchInput,
  Pagination,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  useApiQuery,
  useApiPost,
  useApiPut,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type Device,
  type CreateDeviceRequest,
  type UpdateDeviceRequest,
} from "@eaf/react-ui-kit";

const createDeviceSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  deviceType: z.string().min(1, "Device type is required"),
  fingerprint: z.string().min(1, "Fingerprint is required"),
});

type CreateDeviceForm = z.infer<typeof createDeviceSchema>;

const deviceTypes = ["desktop", "mobile", "tablet", "browser", "other"];

export default function DevicesPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);

  const queryPath = `/api/v1/devices?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<Device>>(
    ["devices", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  const createMutation = useApiPost<Device, CreateDeviceRequest>("/api/v1/devices", {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["devices"] });
      setCreateOpen(false);
      toast({ title: "Device registered", description: "The device has been registered successfully.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to register device", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const trustMutation = useApiPut<Device, UpdateDeviceRequest>(
    `/api/v1/devices/${selectedDevice?.id}`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["devices"] });
        setSelectedDevice(null);
        toast({ title: "Device updated", description: "Device trust status has been updated.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update device", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/devices/${selectedDevice?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["devices"] });
      setSelectedDevice(null);
      toast({ title: "Device removed", description: "The device has been removed.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to remove device", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const createForm = useForm<CreateDeviceForm>({
    resolver: zodResolver(createDeviceSchema),
    defaultValues: { name: "", deviceType: "", fingerprint: "" },
  });

  const handleTrust = (device: Device) => {
    setSelectedDevice(device);
    trustMutation.mutate({ isTrusted: true });
  };

  const handleRevoke = (device: Device) => {
    setSelectedDevice(device);
    trustMutation.mutate({ isTrusted: false });
  };

  const handleDeleteClick = (device: Device) => {
    setSelectedDevice(device);
    setDeleteOpen(true);
  };

  const onCreateSubmit = (formData: CreateDeviceForm) => {
    createMutation.mutate(formData);
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Devices</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage trusted devices and device registrations.
          </p>
        </div>
        <Button onClick={() => { createForm.reset(); setCreateOpen(true); }}>
          Register Device
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Devices</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search devices..."
              className="w-64"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          )}

          {error && (
            <p className="py-8 text-center text-sm text-red-600">
              Failed to load devices. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Fingerprint</TableHead>
                    <TableHead>Trust Status</TableHead>
                    <TableHead>Last Seen</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-gray-500">
                        No devices found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((device) => (
                      <TableRow key={device.id}>
                        <TableCell className="font-medium">{device.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{device.deviceType}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-gray-500">
                          {device.fingerprint.substring(0, 16)}...
                        </TableCell>
                        <TableCell>
                          <Badge variant={device.isTrusted ? "success" : "secondary"}>
                            {device.isTrusted ? "Trusted" : "Untrusted"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(device.lastSeenAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(device.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {device.isTrusted ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRevoke(device)}
                              >
                                Revoke
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleTrust(device)}
                              >
                                Trust
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(device)}
                            >
                              Remove
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {data.items.length} of {data.totalCount} devices
                </p>
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  onPageChange={pagination.setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Device</DialogTitle>
            <DialogDescription>Register a new device for trust management.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Device name"
              error={createForm.formState.errors.name?.message}
              {...createForm.register("name")}
            />
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Device Type</label>
              <Select
                value={createForm.watch("deviceType")}
                onValueChange={(value) => createForm.setValue("deviceType", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select device type" />
                </SelectTrigger>
                <SelectContent>
                  {deviceTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {createForm.formState.errors.deviceType && (
                <p className="text-xs text-red-600">
                  {createForm.formState.errors.deviceType.message}
                </p>
              )}
            </div>
            <Input
              label="Fingerprint"
              placeholder="Device fingerprint"
              error={createForm.formState.errors.fingerprint?.message}
              {...createForm.register("fingerprint")}
            />
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Register
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Remove Device"
        description={`Are you sure you want to remove "${selectedDevice?.name}"? This device will need to be re-registered.`}
        confirmLabel="Remove"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
