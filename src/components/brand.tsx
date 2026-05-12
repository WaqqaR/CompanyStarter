import Link from "next/link";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
  withText = true,
}: {
  className?: string;
  href?: string | null;
  withText?: boolean;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2 font-semibold", className)}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
        <Building2 className="h-4 w-4" strokeWidth={2.25} />
      </span>
      {withText && (
        <span className="text-lg tracking-tight text-slate-900">
          Company<span className="text-brand-600">Starter</span>
        </span>
      )}
    </span>
  );
  if (href === null) return content;
  return <Link href={href}>{content}</Link>;
}
