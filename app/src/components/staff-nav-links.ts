type StaffNavLabels = {
  careOverview: string;
  hub: string;
  catalog: string;
  groups: string;
  operations: string;
};

export function staffBaseLinks(
  role: "pastor" | "leader" | null,
  isOperator: boolean,
  labels: StaffNavLabels,
): { href: string; label: string }[] {
  const base =
    role === "pastor"
      ? [
          { href: "/pastor/care", label: labels.careOverview },
          { href: "/pastor/hub", label: labels.hub },
          { href: "/pastor", label: labels.catalog },
        ]
      : role === "leader"
        ? [{ href: "/leader", label: labels.groups }]
        : [];
  return isOperator ? [...base, { href: "/ops/pilot", label: labels.operations }] : base;
}
