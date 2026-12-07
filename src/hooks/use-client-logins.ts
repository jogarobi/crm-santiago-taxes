import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  ClientLogin,
  CreateClientLoginInput,
  LoginOwner,
  UpdateClientLoginInput,
} from '@/lib/types/client-login';

function ownerKey(owner: LoginOwner) {
  return 'accountId' in owner
    ? (['account', owner.accountId] as const)
    : (['business', owner.businessId] as const);
}

function ownerId(owner: LoginOwner) {
  return 'accountId' in owner ? owner.accountId : owner.businessId;
}

function baseUrl(owner: LoginOwner) {
  return 'accountId' in owner
    ? `/api/accounts/${owner.accountId}/logins`
    : `/api/businesses/${owner.businessId}/logins`;
}

export const loginKeys = {
  all: ['client-logins'] as const,
  list: (owner: LoginOwner) => [...loginKeys.all, ...ownerKey(owner)] as const,
};

async function fetchLogins(owner: LoginOwner): Promise<ClientLogin[]> {
  const res = await fetch(baseUrl(owner));
  if (!res.ok) throw new Error('Failed to fetch logins');
  return res.json();
}

async function createLogin(
  owner: LoginOwner,
  data: CreateClientLoginInput,
): Promise<ClientLogin> {
  const res = await fetch(baseUrl(owner), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create login');
  return res.json();
}

async function updateLogin(
  owner: LoginOwner,
  loginId: number,
  data: UpdateClientLoginInput,
): Promise<ClientLogin> {
  const res = await fetch(`${baseUrl(owner)}/${loginId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update login');
  return res.json();
}

async function deleteLogin(owner: LoginOwner, loginId: number): Promise<void> {
  const res = await fetch(`${baseUrl(owner)}/${loginId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete login');
}

async function revealPassword(
  owner: LoginOwner,
  loginId: number,
  userPassword: string,
): Promise<string> {
  const res = await fetch(`${baseUrl(owner)}/${loginId}/reveal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: userPassword }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to reveal password');
  return data.password;
}

export function useClientLogins(owner: LoginOwner) {
  return useQuery({
    queryKey: loginKeys.list(owner),
    queryFn: () => fetchLogins(owner),
    enabled: !!ownerId(owner),
  });
}

function invalidateAllLogins(queryClient: QueryClient) {
  return () => queryClient.invalidateQueries({ queryKey: loginKeys.all });
}

export function useCreateClientLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      owner,
      data,
    }: {
      owner: LoginOwner;
      data: CreateClientLoginInput;
    }) => createLogin(owner, data),
    // A business login is also listed on its linked people's tabs, so
    // refresh every login list, not just the owner's.
    onSuccess: invalidateAllLogins(queryClient),
  });
}

export function useUpdateClientLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      owner,
      loginId,
      data,
    }: {
      owner: LoginOwner;
      loginId: number;
      data: UpdateClientLoginInput;
    }) => updateLogin(owner, loginId, data),
    // A business login is also listed on its linked people's tabs, so
    // refresh every login list, not just the owner's.
    onSuccess: invalidateAllLogins(queryClient),
  });
}

export function useDeleteClientLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ owner, loginId }: { owner: LoginOwner; loginId: number }) =>
      deleteLogin(owner, loginId),
    // A business login is also listed on its linked people's tabs, so
    // refresh every login list, not just the owner's.
    onSuccess: invalidateAllLogins(queryClient),
  });
}

export function useRevealLoginPassword() {
  return useMutation({
    mutationFn: ({
      owner,
      loginId,
      userPassword,
    }: {
      owner: LoginOwner;
      loginId: number;
      userPassword: string;
    }) => revealPassword(owner, loginId, userPassword),
  });
}
