export type SidebarTool = { id: string; name: string; url: string; icon: string; description: string | null };
export type ShellUser = { name: string; email: string; avatarUrl: string | null; roles: string[]; permissions: string[]; mustSetup2fa: boolean };
