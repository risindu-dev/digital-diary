import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings/settings-form";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { mailMode, serverEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <div>
      <PageHeader
        title="Settings"
        description="Your details, your client, and the defaults every new invoice starts from."
      />
      <SettingsForm settings={settings} mailMode={mailMode()} gmailUser={serverEnv().GMAIL_USER ?? ""} />
    </div>
  );
}
