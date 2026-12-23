import { CodeXml } from "lucide-react";
import { APP_NAME, DISCLAIMER, LOGO_SRC, REPO_URL } from "../brand";
import { Stipple } from "@/components/surfaces";

function Footer() {
  return (
    <footer className="ui relative isolate overflow-hidden bg-wine-950 text-cream-50 print:hidden">
      <Stipple className="-z-10 opacity-70 [--stipple-x:100%] [--stipple-y:100%]" />
      <div className="page-container flex flex-col gap-8 py-12 md:flex-row md:items-end md:justify-between md:py-14">
        <div className="flex items-center gap-4">
          <span className="grid shrink-0 place-items-center rounded-field bg-cream-50 p-2 shadow-1">
            <img src={LOGO_SRC} alt="" className="h-12 w-auto" width="59" height="48" />
          </span>
          <div>
            <p className="font-display text-h3 font-semibold text-cream-50">{APP_NAME}</p>
            <p className="text-small text-champagne-200">Patiala, Punjab, India</p>
          </div>
        </div>
        <div className="max-w-md text-small text-cream-50/80 md:text-right">
          <p>{DISCLAIMER}</p>
          <p className="mt-1 tabular-nums">
            © {new Date().getFullYear()} {APP_NAME}
          </p>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="focus-ring-dark mt-1 inline-flex min-h-11 items-center gap-2 rounded-chip font-medium text-champagne-200 underline-offset-4 hover:underline"
          >
            <CodeXml aria-hidden="true" className="size-4" />
            View the code on GitHub
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
