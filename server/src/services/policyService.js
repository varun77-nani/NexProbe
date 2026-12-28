export function policyVersion(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 64) throw new Error('POLICY_VERSION must be text up to 64 characters.');
  return value.trim();
}

export function policyStatus(user, version) {
  const acceptance = user?.policyAcceptance || (user?.policy && { version: user.policy.acceptedVersion, acceptedAt: user.policy.acceptedAt });
  return {
    requiredVersion: version,
    acceptedVersion: acceptance?.version || null,
    acceptedAt: acceptance?.acceptedAt || null,
    accepted: Boolean(acceptance?.version === version && acceptance?.acceptedAt),
  };
}
