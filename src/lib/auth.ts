import { supabase } from "./supabase";

export type NexaAccountType = "owner_admin" | "company_admin" | "user";
export type NexaBusinessModel = "b2b" | "b2c" | "hybrid";

export type NexaAuthContext = {
  userId: string;
  email: string;
  accountType: NexaAccountType;
  businessModel: NexaBusinessModel;
  organizationId: string | null;
  workspace: string;
};

export type NexaCredentialErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export type NexaSignUpResult = {
  email: string;
  emailConfirmationRequired: boolean;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmailAddress(email: string): NexaCredentialErrors {
  const errors: NexaCredentialErrors = {};
  const normalizedEmail = email.trim();

  if (!normalizedEmail) {
    errors.email = "Email address is required.";
  } else if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  return errors;
}

export function validateSignInCredentials(
  email: string,
  password: string
): NexaCredentialErrors {
  const errors: NexaCredentialErrors = {};
  const normalizedEmail = email.trim();

  if (!normalizedEmail) {
    errors.email = "Email address is required.";
  } else if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  if (!password) {
    errors.password = "Password is required.";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  return errors;
}

export function validateSignUpCredentials(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string
): NexaCredentialErrors {
  const errors = validateSignInCredentials(email, password);

  if (!fullName.trim()) {
    errors.fullName = "Full name is required.";
  } else if (fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }

  if (password && password.length >= 8) {
    if (!/[a-z]/.test(password)) {
      errors.password = "Password must include a lowercase letter.";
    } else if (!/[A-Z]/.test(password)) {
      errors.password = "Password must include an uppercase letter.";
    } else if (!/\d/.test(password)) {
      errors.password = "Password must include a number.";
    } else if (!/[^A-Za-z0-9]/.test(password)) {
      errors.password = "Password must include a special character.";
    }
  }

  if (!confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

function firstValidationError(errors: NexaCredentialErrors) {
  return (
    errors.fullName ??
    errors.email ??
    errors.password ??
    errors.confirmPassword ??
    "Invalid authentication details."
  );
}

export function getNexaAuthErrorMessage(
  error: unknown,
  fallback = "Authentication failed. Please try again."
) {
  const message = error instanceof Error ? error.message : "";

  if (/invalid login credentials/i.test(message)) {
    return "Email or password is incorrect.";
  }
  if (/email not confirmed/i.test(message)) {
    return "Please confirm your email address before signing in.";
  }
  if (/user already registered/i.test(message)) {
    return "An account with this email already exists.";
  }
  if (/password.*(weak|least|characters|strength)/i.test(message)) {
    return "Password does not meet the required security rules.";
  }
  if (/rate limit|too many requests|429/i.test(message)) {
    return "Too many requests were sent to the authentication service. Please wait before trying again.";
  }
  if (/network|fetch/i.test(message)) {
    return "Unable to reach the authentication service. Check your connection and try again.";
  }

  return message || fallback;
}

function mapBusinessModel(value: string | null | undefined): NexaBusinessModel {
  if (value === "B2B") return "b2b";
  if (value === "B2C") return "b2c";
  return "hybrid";
}

export async function loadNexaAuthContext(
  userId: string,
  email: string
): Promise<NexaAuthContext> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("platform_role,status")
    .eq("id", userId)
    .single();

  if (profileError) throw profileError;
  if (profile.status !== "active") {
    throw new Error("Your NexaCRM account is not active.");
  }

  if (profile.platform_role === "owner_admin") {
    return {
      userId,
      email,
      accountType: "owner_admin",
      businessModel: "hybrid",
      organizationId: null,
      workspace: "NexaCRM Platform Console"
    };
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("organization_memberships")
    .select("organization_id,is_primary,status")
    .eq("user_id", userId)
    .eq("status", "active");

  if (membershipError) throw membershipError;

  const membership =
    memberships?.find((item) => item.is_primary) ?? memberships?.[0];

  if (!membership) {
    throw new Error("Your account is not assigned to an active NexaCRM organization.");
  }

  const organizationId = membership.organization_id;

  const [
    { data: organization, error: organizationError },
    { data: settings, error: settingsError },
    { data: userRoles, error: userRolesError }
  ] = await Promise.all([
    supabase
      .from("organizations")
      .select("name")
      .eq("id", organizationId)
      .single(),
    supabase
      .from("organization_settings")
      .select("business_model")
      .eq("organization_id", organizationId)
      .single(),
    supabase
      .from("user_roles")
      .select("role_id")
      .eq("organization_id", organizationId)
      .eq("user_id", userId)
  ]);

  if (organizationError) throw organizationError;
  if (settingsError) throw settingsError;
  if (userRolesError) throw userRolesError;

  const roleIds = (userRoles ?? []).map((item) => item.role_id);
  let roleCodes: string[] = [];

  if (roleIds.length > 0) {
    const { data: roles, error: rolesError } = await supabase
      .from("roles")
      .select("id,code")
      .in("id", roleIds);

    if (rolesError) throw rolesError;
    roleCodes = (roles ?? []).map((role) => role.code);
  }

  return {
    userId,
    email,
    accountType: roleCodes.includes("COMPANY_ADMIN") ? "company_admin" : "user",
    businessModel: mapBusinessModel(settings.business_model),
    organizationId,
    workspace: organization.name
  };
}

export async function signInNexa(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const validationErrors = validateSignInCredentials(normalizedEmail, password);

  if (Object.keys(validationErrors).length > 0) {
    throw new Error(firstValidationError(validationErrors));
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password
  });

  if (error) throw new Error(getNexaAuthErrorMessage(error));
  if (!data.user) throw new Error("Supabase did not return an authenticated user.");

  try {
    return await loadNexaAuthContext(data.user.id, data.user.email ?? normalizedEmail);
  } catch (error) {
    await supabase.auth.signOut();
    throw error;
  }
}

export async function signUpNexa(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string
): Promise<NexaSignUpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const validationErrors = validateSignUpCredentials(
    fullName,
    normalizedEmail,
    password,
    confirmPassword
  );

  if (Object.keys(validationErrors).length > 0) {
    throw new Error(firstValidationError(validationErrors));
  }

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: {
        full_name: fullName.trim()
      }
    }
  });

  if (error) throw new Error(getNexaAuthErrorMessage(error));
  if (!data.user) throw new Error("Supabase did not create the user account.");

  const emailConfirmationRequired = !data.session;

  // Public signup creates an identity/profile only. Organization and role assignment
  // remain an administrative action, so never keep an unassigned signup session active.
  if (data.session) {
    await supabase.auth.signOut();
  }

  return {
    email: data.user.email ?? normalizedEmail,
    emailConfirmationRequired
  };
}

export async function requestNexaPasswordReset(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const validationErrors = validateEmailAddress(normalizedEmail);

  if (Object.keys(validationErrors).length > 0) {
    throw new Error(firstValidationError(validationErrors));
  }

  const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString();

  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo
  });

  if (error) throw new Error(getNexaAuthErrorMessage(error));

  return normalizedEmail;
}

export async function updateNexaPassword(
  password: string,
  confirmPassword: string
) {
  const validationErrors = validateSignUpCredentials(
    "Password reset",
    "reset@nexacrm.local",
    password,
    confirmPassword
  );

  const passwordErrors: NexaCredentialErrors = {
    password: validationErrors.password,
    confirmPassword: validationErrors.confirmPassword
  };

  if (passwordErrors.password || passwordErrors.confirmPassword) {
    throw new Error(firstValidationError(passwordErrors));
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) throw new Error(getNexaAuthErrorMessage(error));

  await supabase.auth.signOut();
}

export function onNexaPasswordRecovery(callback: () => void) {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") callback();
  });

  return () => data.subscription.unsubscribe();
}

export async function restoreNexaSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session?.user) return null;

  const user = data.session.user;
  return loadNexaAuthContext(user.id, user.email ?? "");
}

export async function signOutNexa() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
