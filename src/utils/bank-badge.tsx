export const renderBankBadge = (bankName?: string) => {
  const name = bankName || "Entidad no especificada";
  const lower = name.toLowerCase();

  let badgeStyles = "bg-slate-50 text-slate-700 border-slate-200";
  let dotStyles = "bg-slate-400";

  if (lower.includes("pichincha")) {
    badgeStyles = "bg-amber-50 text-amber-950 border-amber-300/80";
    dotStyles = "bg-amber-500";
  } else if (lower.includes("guayaquil")) {
    badgeStyles = "bg-fuchsia-50 text-fuchsia-950 border-fuchsia-300/80";
    dotStyles = "bg-fuchsia-600";
  } else if (lower.includes("pacífico") || lower.includes("pacifico")) {
    badgeStyles = "bg-blue-50 text-blue-950 border-blue-300/80";
    dotStyles = "bg-blue-600";
  } else if (lower.includes("produbanco")) {
    badgeStyles = "bg-emerald-50 text-emerald-950 border-emerald-300/80";
    dotStyles = "bg-emerald-600";
  } else if (lower.includes("payphone")) {
    badgeStyles = "bg-sky-50 text-sky-950 border-sky-300/80";
    dotStyles = "bg-sky-500";
  } else if (lower.includes("paypal")) {
    badgeStyles = "bg-blue-50 text-blue-950 border-blue-300/80";
    dotStyles = "bg-blue-600";
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${badgeStyles} shadow-2xs tracking-tight`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotStyles} shrink-0`} />
      <span className="truncate max-w-[140px]">{name}</span>
    </span>
  );
};
