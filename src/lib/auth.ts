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
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;
  if (!data.user) throw new Error("Supabase did not return an authenticated user.");

  try {
    return await loadNexaAuthContext(data.user.id, data.user.email ?? email);
  } catch (error) {
    await supabase.auth.signOut();
    throw error;
  }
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
