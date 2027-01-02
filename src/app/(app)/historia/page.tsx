import { HistoryBoard } from "@/components/history-board";
import { RoleNotice } from "@/components/role-notice";
import { requireSessionProfile } from "@/lib/auth";
import { loadHistory } from "@/lib/data";

export default async function HistoryPage() {
  const session = await requireSessionProfile();

  if (!session.profile) {
    return null;
  }

  const history = await loadHistory();

  return (
    <>
      <h1 className="mb-4 text-3xl font-black">Historia zmian</h1>
      <RoleNotice
        role={session.profile.role}
        managerText="Filtrujesz zamówienia i magazyn oraz szukasz po osobie albo wymiarze."
        workerText="Filtrujesz zamówienia i magazyn oraz szukasz po osobie albo wymiarze."
      />
      <HistoryBoard entries={history.data} loadError={history.error} />
    </>
  );
}
