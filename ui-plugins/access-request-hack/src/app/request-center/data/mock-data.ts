/**
 * Mock request catalog for the Hierarchical Request Center.
 *
 * Shapes mirror the real `@sailpoint/angular-sdk` model (Role / AccessProfile /
 * EntitlementV2 / Source) so this could be swapped for live Search aggregations
 * with no UI change. The four top-level categories are a *derived* business
 * taxonomy over the real requestable types — each carries the honest underlying
 * type for a tooltip.
 */

export type RiskBand = 'low' | 'elevated' | 'critical';
export type PrivilegeLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
/** Native ISC requestable types. */
export type RequestableType = 'ROLE' | 'ACCESS_PROFILE' | 'ENTITLEMENT';
/** Availability status — a separate axis from risk (badges, not colour). */
export type AccessStatus = 'AVAILABLE' | 'OWNED' | 'PENDING';

export interface Source {
  id: string;
  name: string;
  /** Connector family — drives the Infrastructure vs Applications split. */
  connector: string;
  kind: 'app' | 'infra';
  icon: string;
}

export interface MetadataTag {
  /** e.g. SOX, PII, PRIVILEGED, SOD */
  key: string;
  name: string;
}

export interface RiskFactor {
  label: string;
  points: number;
}

export interface RequestItem {
  id: string;
  type: RequestableType;
  name: string;
  description: string;
  sourceId: string;
  /** For access profiles / roles: the child access this bundles. */
  childCount: number;
  /** Distinct sources spanned (roles are cross-source; others = 1). */
  sourceCount: number;
  privilege: PrivilegeLevel;
  tags: MetadataTag[];
  permissions: string[];
  approvalSteps: number;
  commentsRequired: boolean;
  recommended: boolean;
  status: AccessStatus;
  /** Derived. */
  riskScore: number;
  riskBand: RiskBand;
  riskFactors: RiskFactor[];
  /** Child previews for the detail drawer (names only). */
  children: { name: string; privilege: PrivilegeLevel }[];
}

export interface Category {
  id: string;
  /** Playful label shown on the tile. */
  label: string;
  /** Honest underlying meaning, surfaced in a tooltip. */
  honest: string;
  tagline: string;
  icon: string;
  accent: string;
  itemCount: number;
  sourceCount: number;
  items: RequestItem[];
}

const PRIV_POINTS: Record<PrivilegeLevel, number> = { NONE: 0, LOW: 12, MEDIUM: 30, HIGH: 50 };

/** Compute a 0–100 risk score + contributing factors from the item's signals. */
function scoreRisk(i: {
  privilege: PrivilegeLevel;
  tags: MetadataTag[];
  childCount: number;
  sourceCount: number;
  approvalSteps: number;
  commentsRequired: boolean;
  permissions: string[];
}): { score: number; band: RiskBand; factors: RiskFactor[] } {
  const factors: RiskFactor[] = [];

  const priv = PRIV_POINTS[i.privilege];
  if (priv) factors.push({ label: `${i.privilege} privilege level`, points: priv });

  const sensitive = i.tags.filter((t) => ['SOX', 'PII', 'PRIVILEGED', 'SOD', 'PCI'].includes(t.key));
  if (sensitive.length) {
    const p = Math.min(24, sensitive.length * 9);
    factors.push({ label: `Sensitivity: ${sensitive.map((t) => t.key).join(', ')}`, points: p });
  }

  if (i.childCount > 1) {
    const p = Math.min(15, Math.round(Math.log2(i.childCount + 1) * 4));
    factors.push({ label: `Bundles ${i.childCount} access items (blast radius)`, points: p });
  }

  if (i.sourceCount > 1) {
    const p = Math.min(10, (i.sourceCount - 1) * 3);
    factors.push({ label: `Spans ${i.sourceCount} sources`, points: p });
  }

  const admin = i.permissions.some((p) => /admin|write|delete|manage/i.test(p));
  if (admin) factors.push({ label: 'Grants write / admin permissions', points: 8 });

  const friction =
    Math.min(9, i.approvalSteps * 3) + (i.commentsRequired ? 3 : 0);
  if (friction) factors.push({ label: `${i.approvalSteps}-step approval${i.commentsRequired ? ' + justification' : ''}`, points: friction });

  const score = Math.max(0, Math.min(100, factors.reduce((s, f) => s + f.points, 0)));
  const band: RiskBand = score < 34 ? 'low' : score < 67 ? 'elevated' : 'critical';
  return { score, band, factors };
}

// --- Sources --------------------------------------------------------------
const SOURCES: Source[] = [
  { id: 'src-workday', name: 'Workday', connector: 'Workday', kind: 'app', icon: 'building' },
  { id: 'src-sfdc', name: 'Salesforce', connector: 'Salesforce', kind: 'app', icon: 'cloud' },
  { id: 'src-slack', name: 'Slack', connector: 'Slack', kind: 'app', icon: 'chat' },
  { id: 'src-zendesk', name: 'Zendesk', connector: 'Zendesk', kind: 'app', icon: 'lifebuoy' },
  { id: 'src-github', name: 'GitHub', connector: 'GitHub', kind: 'app', icon: 'code' },
  { id: 'src-aws', name: 'AWS Production', connector: 'AWS', kind: 'infra', icon: 'server' },
  { id: 'src-azure', name: 'Azure Core', connector: 'Azure', kind: 'infra', icon: 'server' },
  { id: 'src-k8s', name: 'Kubernetes Prod', connector: 'Kubernetes', kind: 'infra', icon: 'boxes' },
  { id: 'src-pg', name: 'Postgres Warehouse', connector: 'PostgreSQL', kind: 'infra', icon: 'database' },
  { id: 'src-ad', name: 'Active Directory', connector: 'Active Directory', kind: 'infra', icon: 'key' },
];
export const SOURCE_BY_ID = new Map(SOURCES.map((s) => [s.id, s]));

const TAG = (key: string, name: string): MetadataTag => ({ key, name });

let seq = 0;
function makeItem(p: {
  type: RequestableType;
  name: string;
  description: string;
  sourceId: string;
  privilege: PrivilegeLevel;
  tags?: MetadataTag[];
  permissions?: string[];
  childCount?: number;
  sourceCount?: number;
  approvalSteps?: number;
  commentsRequired?: boolean;
  recommended?: boolean;
  status?: AccessStatus;
  children?: { name: string; privilege: PrivilegeLevel }[];
}): RequestItem {
  const tags = p.tags ?? [];
  const permissions = p.permissions ?? [];
  const childCount = p.childCount ?? 0;
  const sourceCount = p.sourceCount ?? 1;
  const approvalSteps = p.approvalSteps ?? 1;
  const commentsRequired = p.commentsRequired ?? false;
  const { score, band, factors } = scoreRisk({
    privilege: p.privilege,
    tags,
    childCount,
    sourceCount,
    approvalSteps,
    commentsRequired,
    permissions,
  });
  return {
    id: `item-${++seq}`,
    type: p.type,
    name: p.name,
    description: p.description,
    sourceId: p.sourceId,
    childCount,
    sourceCount,
    privilege: p.privilege,
    tags,
    permissions,
    approvalSteps,
    commentsRequired,
    recommended: p.recommended ?? false,
    status: p.status ?? 'AVAILABLE',
    riskScore: score,
    riskBand: band,
    riskFactors: factors,
    children: p.children ?? [],
  };
}

// --- Items ----------------------------------------------------------------
const ROLES: RequestItem[] = [
  makeItem({
    type: 'ROLE', name: 'Financial Analyst', sourceId: 'src-workday',
    description: 'Everything a finance analyst needs on day one — reporting, ledgers, and forecasting tools.',
    privilege: 'MEDIUM', childCount: 6, sourceCount: 3, approvalSteps: 2, commentsRequired: true,
    tags: [TAG('SOX', 'SOX Controlled')], recommended: true,
    children: [
      { name: 'Workday · Financial Reporting', privilege: 'MEDIUM' },
      { name: 'Salesforce · Revenue Dashboards', privilege: 'LOW' },
      { name: 'Postgres · Warehouse Read', privilege: 'LOW' },
    ],
  }),
  makeItem({
    type: 'ROLE', name: 'DevOps Engineer', sourceId: 'src-aws',
    description: 'Full delivery pipeline access across cloud infra, source control, and on-call tooling.',
    privilege: 'HIGH', childCount: 9, sourceCount: 4, approvalSteps: 3, commentsRequired: true,
    tags: [TAG('PRIVILEGED', 'Privileged Access'), TAG('SOD', 'SoD Sensitive')], permissions: ['admin', 'write'],
    children: [
      { name: 'AWS · Production Admin', privilege: 'HIGH' },
      { name: 'Kubernetes · Cluster Operator', privilege: 'HIGH' },
      { name: 'GitHub · Repo Maintain', privilege: 'MEDIUM' },
    ],
  }),
  makeItem({
    type: 'ROLE', name: 'Sales Engineer', sourceId: 'src-sfdc',
    description: 'CRM, demo environments, and collaboration tools for pre-sales work.',
    privilege: 'LOW', childCount: 4, sourceCount: 2, approvalSteps: 1,
    children: [
      { name: 'Salesforce · Opportunity Editor', privilege: 'LOW' },
      { name: 'Slack · Sales Channels', privilege: 'NONE' },
    ],
  }),
  makeItem({
    type: 'ROLE', name: 'HR Generalist', sourceId: 'src-workday',
    description: 'People-data access for employee lifecycle management.',
    privilege: 'MEDIUM', childCount: 5, sourceCount: 2, approvalSteps: 2, commentsRequired: true,
    tags: [TAG('PII', 'Personal Data')], status: 'OWNED',
    children: [{ name: 'Workday · Employee Records', privilege: 'MEDIUM' }],
  }),
];

const APPS: RequestItem[] = [
  makeItem({ type: 'ACCESS_PROFILE', name: 'Salesforce — Opportunity Editor', sourceId: 'src-sfdc',
    description: 'Create and edit opportunities, quotes, and forecasts.',
    privilege: 'LOW', childCount: 4, permissions: ['write'], recommended: true,
    children: [{ name: 'Opportunity: Edit', privilege: 'LOW' }, { name: 'Quote: Create', privilege: 'LOW' }] }),
  makeItem({ type: 'ACCESS_PROFILE', name: 'Salesforce — Admin Console', sourceId: 'src-sfdc',
    description: 'Org-wide configuration and user management.',
    privilege: 'HIGH', childCount: 12, permissions: ['admin'], approvalSteps: 3, commentsRequired: true,
    tags: [TAG('PRIVILEGED', 'Privileged Access')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Slack — #finance-private', sourceId: 'src-slack',
    description: 'Membership of the private finance channel.', privilege: 'LOW', tags: [TAG('PII', 'Personal Data')] }),
  makeItem({ type: 'ACCESS_PROFILE', name: 'Zendesk — Agent', sourceId: 'src-zendesk',
    description: 'Respond to and triage support tickets.', privilege: 'LOW', childCount: 3, permissions: ['write'] }),
  makeItem({ type: 'ACCESS_PROFILE', name: 'GitHub — Repo Maintainer', sourceId: 'src-github',
    description: 'Merge, manage branches, and configure a repository.',
    privilege: 'MEDIUM', childCount: 5, permissions: ['write', 'manage'], approvalSteps: 2,
    tags: [TAG('SOD', 'SoD Sensitive')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Workday — Compensation Viewer', sourceId: 'src-workday',
    description: 'Read salary and compensation bands.', privilege: 'MEDIUM', status: 'PENDING',
    tags: [TAG('PII', 'Personal Data'), TAG('SOX', 'SOX Controlled')], permissions: ['read'] }),
];

const INFRA: RequestItem[] = [
  makeItem({ type: 'ACCESS_PROFILE', name: 'AWS — Production Admin', sourceId: 'src-aws',
    description: 'Administrative control over production AWS accounts.',
    privilege: 'HIGH', childCount: 18, permissions: ['admin', 'delete'], approvalSteps: 3, commentsRequired: true,
    tags: [TAG('PRIVILEGED', 'Privileged Access'), TAG('SOD', 'SoD Sensitive')] }),
  makeItem({ type: 'ACCESS_PROFILE', name: 'AWS — Read-Only Auditor', sourceId: 'src-aws',
    description: 'View-only access to production resources for audit.',
    privilege: 'LOW', childCount: 8, permissions: ['read'], recommended: true }),
  makeItem({ type: 'ENTITLEMENT', name: 'Kubernetes — Cluster Operator', sourceId: 'src-k8s',
    description: 'Deploy and manage workloads in the production cluster.',
    privilege: 'HIGH', permissions: ['write', 'admin'], approvalSteps: 2, commentsRequired: true,
    tags: [TAG('PRIVILEGED', 'Privileged Access')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Postgres — Warehouse Read', sourceId: 'src-pg',
    description: 'Read access to the analytics warehouse.', privilege: 'LOW', permissions: ['read'] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Postgres — Schema Owner', sourceId: 'src-pg',
    description: 'Full DDL control over warehouse schemas.',
    privilege: 'HIGH', permissions: ['admin', 'write'], approvalSteps: 2, tags: [TAG('SOD', 'SoD Sensitive')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Active Directory — Domain Admins', sourceId: 'src-ad',
    description: 'Domain-wide administrative group.',
    privilege: 'HIGH', permissions: ['admin'], approvalSteps: 3, commentsRequired: true,
    tags: [TAG('PRIVILEGED', 'Privileged Access'), TAG('SOD', 'SoD Sensitive')] }),
];

const GOV: RequestItem[] = [
  makeItem({ type: 'ENTITLEMENT', name: 'Workday — Payroll Approver', sourceId: 'src-workday',
    description: 'Approve payroll runs — a SOX key control.',
    privilege: 'HIGH', permissions: ['approve', 'write'], approvalSteps: 3, commentsRequired: true,
    tags: [TAG('SOX', 'SOX Controlled'), TAG('SOD', 'SoD Sensitive')] }),
  makeItem({ type: 'ACCESS_PROFILE', name: 'Finance — Journal Entry Poster', sourceId: 'src-workday',
    description: 'Post and reverse general-ledger journal entries.',
    privilege: 'HIGH', childCount: 6, permissions: ['write'], approvalSteps: 2, commentsRequired: true,
    tags: [TAG('SOX', 'SOX Controlled')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Salesforce — PII Export', sourceId: 'src-sfdc',
    description: 'Bulk export of customer personal data.',
    privilege: 'MEDIUM', permissions: ['export', 'read'], approvalSteps: 2, commentsRequired: true,
    tags: [TAG('PII', 'Personal Data'), TAG('PCI', 'Cardholder Data')] }),
  makeItem({ type: 'ENTITLEMENT', name: 'Zendesk — Card Data Viewer', sourceId: 'src-zendesk',
    description: 'View masked payment records on tickets.',
    privilege: 'MEDIUM', permissions: ['read'], tags: [TAG('PCI', 'Cardholder Data')] }),
];

function distinctSources(items: RequestItem[]): number {
  const s = new Set<string>();
  for (const i of items) s.add(i.sourceId);
  return s.size;
}

export const CATEGORIES: Category[] = [
  {
    id: 'roles', label: 'Job Roles', honest: 'Requestable type: ROLE',
    tagline: 'Everything your job needs, bundled', icon: 'briefcase', accent: 'terracotta',
    itemCount: ROLES.length, sourceCount: distinctSources(ROLES), items: ROLES,
  },
  {
    id: 'apps', label: 'Applications', honest: 'Access Profiles & Entitlements on app connectors',
    tagline: 'Access to the tools you use', icon: 'grid', accent: 'ochre',
    itemCount: APPS.length, sourceCount: distinctSources(APPS), items: APPS,
  },
  {
    id: 'infra', label: 'Infrastructure Controls', honest: 'Access on cloud / infra connectors',
    tagline: 'Cloud, clusters, and databases', icon: 'server', accent: 'sage',
    itemCount: INFRA.length, sourceCount: distinctSources(INFRA), items: INFRA,
  },
  {
    id: 'gov', label: 'Governance & Compliance', honest: 'Access tagged SOX / PII / PCI or SoD-sensitive',
    tagline: 'Regulated and sensitive access', icon: 'shield', accent: 'clay',
    itemCount: GOV.length, sourceCount: distinctSources(GOV), items: GOV,
  },
];
export const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

/** Group a category's items by source — the middle drill level for apps/infra. */
export interface SourceGroup {
  source: Source;
  items: RequestItem[];
}
export function sourceGroups(cat: Category): SourceGroup[] {
  const by = new Map<string, RequestItem[]>();
  for (const i of cat.items) {
    (by.get(i.sourceId) ?? by.set(i.sourceId, []).get(i.sourceId)!).push(i);
  }
  return [...by.entries()].map(([id, items]) => ({ source: SOURCE_BY_ID.get(id)!, items }));
}

export const RISK_LABEL: Record<RiskBand, string> = {
  low: 'Low risk', elevated: 'Elevated risk', critical: 'Critical risk',
};

/** Mock identities for the "request for others" picker. */
export interface Person {
  id: string;
  name: string;
  title: string;
  dept: string;
  accent: string;
}
export const PEOPLE: Person[] = [
  { id: 'p1', name: 'Ava Martinez', title: 'Financial Analyst', dept: 'Finance', accent: 'terracotta' },
  { id: 'p2', name: 'Liam Okafor', title: 'Platform Engineer', dept: 'Engineering', accent: 'sage' },
  { id: 'p3', name: 'Noah Kim', title: 'Account Executive', dept: 'Sales', accent: 'ochre' },
  { id: 'p4', name: 'Priya Nair', title: 'People Partner', dept: 'HR', accent: 'clay' },
  { id: 'p5', name: 'Sofia Rossi', title: 'Support Lead', dept: 'Customer Success', accent: 'terracotta' },
  { id: 'p6', name: 'Diego Alvarez', title: 'Data Engineer', dept: 'Data', accent: 'sage' },
  { id: 'p7', name: 'Mei Chen', title: 'Security Analyst', dept: 'Security', accent: 'ochre' },
];
export function initials(name: string): string {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('');
}
