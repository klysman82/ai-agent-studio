/**
 * Shared contracts for communication between NEXUS modules.
 *
 * This file defines boundaries only. It does not start services, perform
 * network requests, or provide runtime isolation by itself.
 */

export type NexusModuleStatus = "active" | "degraded" | "disabled";

export type NexusModuleDependency = {
  moduleId: string;
  minContractVersion: number;
  maxContractVersion?: number;
};

export type NexusModuleDescriptor = {
  id: string;
  version: string;
  contractVersion: number;
  status: NexusModuleStatus;
  dependencies: NexusModuleDependency[];
};

export type IntegrationIssue = {
  code:
    | "duplicate_module"
    | "invalid_contract_version"
    | "missing_dependency"
    | "disabled_dependency"
    | "degraded_dependency"
    | "incompatible_contract_version";
  severity: "error" | "warning";
  moduleId: string;
  dependencyId?: string;
  message: string;
};

export type IntegrationMetadata = {
  correlationId: string;
  occurredAt: string;
};

export type IntegrationEnvelope<TPayload> = IntegrationMetadata & {
  sourceModule: string;
  targetModule: string;
  contractVersion: number;
  payload: TPayload;
};

export type NexusIntegrationError = {
  code:
    | "VALIDATION"
    | "NOT_FOUND"
    | "UNAVAILABLE"
    | "TIMEOUT"
    | "CONFLICT"
    | "PERMISSION_DENIED"
    | "INTERNAL";
  message: string;
  retryable: boolean;
  correlationId: string;
};

export type NexusResult<TData> =
  | { ok: true; data: TData; metadata: IntegrationMetadata }
  | { ok: false; error: NexusIntegrationError };

export function successResult<TData>(
  data: TData,
  metadata: IntegrationMetadata,
): NexusResult<TData> {
  return { ok: true, data, metadata };
}

export function failureResult<TData = never>(error: NexusIntegrationError): NexusResult<TData> {
  return { ok: false, error };
}

function isValidContractVersion(version: number): boolean {
  return Number.isSafeInteger(version) && version > 0;
}

/**
 * Checks whether a provider satisfies one consumer dependency declaration.
 * Contract versions are integer API generations, not package versions.
 */
export function checkDependencyCompatibility(
  consumerId: string,
  dependency: NexusModuleDependency,
  provider: NexusModuleDescriptor | undefined,
): IntegrationIssue[] {
  if (!provider) {
    return [
      {
        code: "missing_dependency",
        severity: "error",
        moduleId: consumerId,
        dependencyId: dependency.moduleId,
        message: `Required module "${dependency.moduleId}" is not registered.`,
      },
    ];
  }

  if (provider.status === "disabled") {
    return [
      {
        code: "disabled_dependency",
        severity: "error",
        moduleId: consumerId,
        dependencyId: provider.id,
        message: `Required module "${provider.id}" is disabled.`,
      },
    ];
  }

  const validRange =
    isValidContractVersion(dependency.minContractVersion) &&
    (dependency.maxContractVersion === undefined ||
      (isValidContractVersion(dependency.maxContractVersion) &&
        dependency.maxContractVersion >= dependency.minContractVersion));

  if (
    !validRange ||
    !isValidContractVersion(provider.contractVersion) ||
    provider.contractVersion < dependency.minContractVersion ||
    (dependency.maxContractVersion !== undefined &&
      provider.contractVersion > dependency.maxContractVersion)
  ) {
    return [
      {
        code: "incompatible_contract_version",
        severity: "error",
        moduleId: consumerId,
        dependencyId: provider.id,
        message: `Module "${provider.id}" contract version ${provider.contractVersion} does not satisfy the declared version range.`,
      },
    ];
  }

  if (provider.status === "degraded") {
    return [
      {
        code: "degraded_dependency",
        severity: "warning",
        moduleId: consumerId,
        dependencyId: provider.id,
        message: `Dependency "${provider.id}" is degraded; calls may be unavailable.`,
      },
    ];
  }

  return [];
}

/**
 * Validates a module registry without starting or mutating any module.
 * Errors block integration; warnings require visibility and monitoring.
 */
export function validateModuleRegistry(modules: NexusModuleDescriptor[]): IntegrationIssue[] {
  const issues: IntegrationIssue[] = [];
  const byId = new Map<string, NexusModuleDescriptor>();

  for (const module of modules) {
    if (byId.has(module.id)) {
      issues.push({
        code: "duplicate_module",
        severity: "error",
        moduleId: module.id,
        message: `Module "${module.id}" is registered more than once.`,
      });
      continue;
    }

    byId.set(module.id, module);

    if (!isValidContractVersion(module.contractVersion)) {
      issues.push({
        code: "invalid_contract_version",
        severity: "error",
        moduleId: module.id,
        message: `Module "${module.id}" has an invalid contract version.`,
      });
    }
  }

  for (const module of modules) {
    for (const dependency of module.dependencies) {
      issues.push(
        ...checkDependencyCompatibility(module.id, dependency, byId.get(dependency.moduleId)),
      );
    }
  }

  return issues;
}
