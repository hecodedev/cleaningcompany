import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/primitives";

export function SearchError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="my-3">
      <Notice tone="danger">
        <span className="flex flex-wrap items-center justify-between gap-2">
          {message}
          <Button size="sm" variant="secondary" onClick={retry}>Tentar novamente</Button>
        </span>
      </Notice>
    </div>
  );
}
