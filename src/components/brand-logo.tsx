import Image from "next/image";
import Link from "next/link";

type Props = {
  href?: string;
  roleLabel?: string;
  inverted?: boolean;
};

export function BrandLogo({ href = "/", roleLabel, inverted = false }: Props) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-2.5">
      <span className="grid h-10 w-9 shrink-0 place-items-center">
        <Image
          src="/jersey-ops-logo.png"
          alt=""
          aria-hidden="true"
          width={768}
          height={881}
          loading="eager"
          className="h-full w-full object-contain"
        />
      </span>
      <span className={`font-black tracking-tight ${inverted ? "text-white" : "text-slate-900"}`}>
        JERSEY OPS
      </span>
      {roleLabel && (
        <span className="ml-1 text-xs font-black text-orange-500">{roleLabel}</span>
      )}
    </Link>
  );
}
