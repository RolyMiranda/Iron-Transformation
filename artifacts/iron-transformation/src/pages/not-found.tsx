import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";

export default function NotFound() {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language?.startsWith("es") ?? false;

  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-background px-5 py-20 text-foreground">
      <Empty className="w-full max-w-2xl">
        <EmptyHeader>
          <EmptyTitle>{isSpanish ? "Página no disponible" : "Page not available"}</EmptyTitle>
          <EmptyDescription>
            {isSpanish
              ? "Esta página local no está disponible. Aun así, puedes contarnos sobre tu proyecto y nuestro equipo revisará los detalles contigo."
              : "This local page is unavailable. You can still tell us about your project, and our team will review the details with you."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/">{isSpanish ? "Volver al inicio" : "Return to home"}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
