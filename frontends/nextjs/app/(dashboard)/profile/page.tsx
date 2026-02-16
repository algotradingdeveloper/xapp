"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  TabsRoot,
  TabsList,
  TabsTrigger,
  TabsContent,
  Spinner,
  Badge,
  useAuth,
  useAuthStore,
  useApiPut,
  useApiPost,
  useApiQueryClient,
  toast,
  ApiError,
  type User,
  type UpdateUserRequest,
  type ChangePasswordRequest,
  type MfaSetupResponse,
} from "@eaf/react-ui-kit";

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  email: z.string().email("Please enter a valid email address"),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const mfaVerifySchema = z.object({
  code: z
    .string()
    .length(6, "Code must be 6 digits")
    .regex(/^\d+$/, "Code must contain only digits"),
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;
type MfaVerifyForm = z.infer<typeof mfaVerifySchema>;

export default function ProfilePage() {
  const { fetchCurrentUser } = useAuth();
  const user = useAuthStore((s) => s.user);
  const queryClient = useApiQueryClient();

  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(null);
  const [showMfaSetup, setShowMfaSetup] = useState(false);

  const updateProfileMutation = useApiPut<User, UpdateUserRequest>(
    "/api/v1/users/me",
    {
      onSuccess: async () => {
        await fetchCurrentUser();
        toast({ title: "Profile updated", description: "Your profile has been updated successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update profile", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const changePasswordMutation = useApiPost<void, ChangePasswordRequest>(
    "/api/v1/auth/change-password",
    {
      onSuccess: () => {
        passwordForm.reset();
        toast({ title: "Password changed", description: "Your password has been changed successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to change password", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const mfaSetupMutation = useApiPost<MfaSetupResponse, void>(
    "/api/v1/auth/mfa/setup",
    {
      onSuccess: (data) => {
        setMfaSetupData(data);
        setShowMfaSetup(true);
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to setup MFA", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const mfaVerifyMutation = useApiPost<void, { code: string }>(
    "/api/v1/auth/mfa/verify",
    {
      onSuccess: async () => {
        await fetchCurrentUser();
        setShowMfaSetup(false);
        setMfaSetupData(null);
        toast({ title: "MFA enabled", description: "Multi-factor authentication has been enabled on your account.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Verification failed", description: err.body?.detail || "Invalid code. Please try again.", variant: "destructive" });
      },
    }
  );

  const mfaDisableMutation = useApiPost<void, void>(
    "/api/v1/auth/mfa/disable",
    {
      onSuccess: async () => {
        await fetchCurrentUser();
        toast({ title: "MFA disabled", description: "Multi-factor authentication has been disabled.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to disable MFA", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const mfaVerifyForm = useForm<MfaVerifyForm>({
    resolver: zodResolver(mfaVerifySchema),
    defaultValues: { code: "" },
  });

  const onProfileSubmit = (data: ProfileForm) => {
    updateProfileMutation.mutate(data);
  };

  const onPasswordSubmit = (data: PasswordForm) => {
    changePasswordMutation.mutate({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
  };

  const onMfaVerifySubmit = (data: MfaVerifyForm) => {
    mfaVerifyMutation.mutate({ code: data.code });
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Profile</h2>
        <p className="mt-1 text-sm text-gray-500">
          Manage your account settings and security preferences.
        </p>
      </div>

      <TabsRoot defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="password">Password</TabsTrigger>
          <TabsTrigger value="mfa">Multi-Factor Auth</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Update your name and email address.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={profileForm.handleSubmit(onProfileSubmit)}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    error={profileForm.formState.errors.firstName?.message}
                    {...profileForm.register("firstName")}
                  />
                  <Input
                    label="Last Name"
                    error={profileForm.formState.errors.lastName?.message}
                    {...profileForm.register("lastName")}
                  />
                </div>
                <Input
                  label="Email"
                  type="email"
                  error={profileForm.formState.errors.email?.message}
                  {...profileForm.register("email")}
                />
                <div className="flex items-center gap-4 pt-2 text-sm text-gray-500">
                  <span>Username: <strong>{user.username}</strong></span>
                  <span>Organization: <strong>{user.organizationId}</strong></span>
                </div>
                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    loading={updateProfileMutation.isPending}
                  >
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Password Tab */}
        <TabsContent value="password">
          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Update your password. You will need to enter your current password.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                className="max-w-md space-y-4"
              >
                <Input
                  label="Current Password"
                  type="password"
                  autoComplete="current-password"
                  error={passwordForm.formState.errors.currentPassword?.message}
                  {...passwordForm.register("currentPassword")}
                />
                <Input
                  label="New Password"
                  type="password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.newPassword?.message}
                  {...passwordForm.register("newPassword")}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.confirmPassword?.message}
                  {...passwordForm.register("confirmPassword")}
                />
                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    loading={changePasswordMutation.isPending}
                  >
                    Change Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* MFA Tab */}
        <TabsContent value="mfa">
          <Card>
            <CardHeader>
              <CardTitle>Multi-Factor Authentication</CardTitle>
              <CardDescription>
                Add an extra layer of security to your account using a TOTP authenticator app.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant={user.mfaEnabled ? "success" : "secondary"}>
                  {user.mfaEnabled ? "Enabled" : "Disabled"}
                </Badge>
                <span className="text-sm text-gray-500">
                  {user.mfaEnabled
                    ? "MFA is currently enabled on your account."
                    : "MFA is not yet enabled. We recommend enabling it for added security."}
                </span>
              </div>

              {!user.mfaEnabled && !showMfaSetup && (
                <Button
                  onClick={() => mfaSetupMutation.mutate()}
                  loading={mfaSetupMutation.isPending}
                >
                  Enable MFA
                </Button>
              )}

              {user.mfaEnabled && (
                <Button
                  variant="destructive"
                  onClick={() => mfaDisableMutation.mutate()}
                  loading={mfaDisableMutation.isPending}
                >
                  Disable MFA
                </Button>
              )}

              {showMfaSetup && mfaSetupData && (
                <div className="space-y-4 rounded-md border border-gray-200 p-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-900">
                      Step 1: Scan QR Code
                    </h4>
                    <p className="mt-1 text-sm text-gray-500">
                      Scan this QR code with your authenticator app (e.g., Google Authenticator, Authy).
                    </p>
                    <div className="mt-3 flex justify-center rounded-md bg-white p-4">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mfaSetupData.qrCodeUri)}`}
                        alt="MFA QR Code"
                        className="h-48 w-48"
                      />
                    </div>
                    <p className="mt-2 text-center text-xs text-gray-500">
                      Manual entry key: <code className="font-mono">{mfaSetupData.secret}</code>
                    </p>
                  </div>

                  <div>
                    <h4 className="text-sm font-medium text-gray-900">
                      Step 2: Enter Verification Code
                    </h4>
                    <form
                      onSubmit={mfaVerifyForm.handleSubmit(onMfaVerifySubmit)}
                      className="mt-2 flex items-end gap-3"
                    >
                      <Input
                        label="6-digit code"
                        placeholder="000000"
                        maxLength={6}
                        error={mfaVerifyForm.formState.errors.code?.message}
                        {...mfaVerifyForm.register("code")}
                      />
                      <Button
                        type="submit"
                        loading={mfaVerifyMutation.isPending}
                      >
                        Verify
                      </Button>
                    </form>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowMfaSetup(false);
                      setMfaSetupData(null);
                    }}
                  >
                    Cancel Setup
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </TabsRoot>
    </div>
  );
}
