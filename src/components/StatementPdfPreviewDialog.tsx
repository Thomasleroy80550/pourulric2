import { useEffect, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { StatementDocument } from '@/lib/admin-api';
import { CADENCE_PAGE_HEIGHT, CADENCE_PAGE_WIDTH, prepareCadenceStatementPdf, type CadencePage } from '@/lib/cadence-statement-pdf';
import { statementPdfFilename } from '@/lib/pdf-utils';

interface StatementPdfPreviewDialogProps {
  statement: StatementDocument;
  onClose: () => void;
  draft?: boolean;
  pendingCount?: number;
}

function StatementPage({ page, number }: { page: CadencePage; number: number }) {
  return (
    <svg viewBox={`0 0 ${CADENCE_PAGE_WIDTH} ${CADENCE_PAGE_HEIGHT}`} role="img" aria-label={`Page ${number} du relevé`} className="block h-auto w-full min-w-[760px] bg-white shadow-sm ring-1 ring-slate-900/10" fontFamily="Helvetica, Arial, sans-serif">
      {page.map((item, index) => {
        if (item.kind === 'box') {
          return <rect key={index} x={item.x} y={item.y} width={item.width} height={item.height} rx={item.radius} fill={item.fill} stroke={item.border} strokeWidth={0.25} />;
        }
        if (item.kind === 'image') {
          return <image key={index} href={item.src} x={item.x} y={item.y} width={item.width} height={item.height} />;
        }
        return <text key={index} x={item.x} y={item.y} fill={item.color} fontSize={item.size * 25.4 / 72} fontWeight={item.bold ? 700 : 400} textAnchor={item.align === 'right' ? 'end' : 'start'} xmlSpace="preserve">{item.value}</text>;
      })}
    </svg>
  );
}

export default function StatementPdfPreviewDialog({ statement, onClose, draft, pendingCount = 0 }: StatementPdfPreviewDialogProps) {
  const [preview, setPreview] = useState<{ pages: CadencePage[]; url?: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    setPreview(null);
    setFailed(false);

    async function loadPreview() {
      try {
        const { pages, pdf } = await prepareCadenceStatementPdf(statement, pendingCount);
        if (!active) return;
        if (!pendingCount) url = URL.createObjectURL(pdf.output('blob'));
        setPreview({ pages, url });
      } catch (error) {
        if (!active) return;
        console.error('Impossible de préparer le relevé Cadence :', error);
        setFailed(true);
      }
    }

    void loadPreview();
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [statement, pendingCount]);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] w-[calc(100%_-_1.5rem)] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-5 pb-4 pt-5 pr-12 sm:px-6 sm:pr-12">
          <DialogTitle className="flex items-center gap-2.5"><FileText className="h-5 w-5 text-primary" /> Aperçu PDF du relevé</DialogTitle>
          <DialogDescription>
            {statement.period} · A4 paysage.{draft && ' Rien n’est publié ni envoyé depuis cet aperçu.'}
          </DialogDescription>
        </DialogHeader>
        {pendingCount > 0 && <p className="mx-5 mb-3 shrink-0 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 sm:mx-6">Aperçu partiel : seuls les séjours complets sont inclus. Le PDF sera téléchargeable une fois les autres montants renseignés.</p>}
        {preview ? (
          <div className="min-h-0 flex-1 overflow-auto border-y bg-slate-100 p-3 sm:p-5" tabIndex={0} role="region" aria-label="Pages du relevé">
            <div className="mx-auto max-w-5xl space-y-4">
              {preview.pages.map((page, index) => <StatementPage key={index} page={page} number={index + 1} />)}
            </div>
          </div>
        ) : (
          <div className="grid min-h-40 place-items-center border-y p-4 text-center text-sm text-muted-foreground">
            {failed ? <p role="alert">Impossible de préparer l’aperçu du relevé. Fermez la fenêtre puis réessayez.</p> : (
              <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Génération de l’aperçu…</p>
            )}
          </div>
        )}
        <DialogFooter className="shrink-0 flex-wrap items-center gap-2 px-5 py-4 sm:px-6">
          {preview && <span className="mr-auto text-sm text-muted-foreground">{preview.pages.length} {preview.pages.length === 1 ? 'page' : 'pages'}</span>}
          <Button type="button" variant="outline" onClick={onClose}>Fermer</Button>
          {preview?.url && <Button asChild><a href={preview.url} download={statementPdfFilename(statement)}><Download className="mr-2 h-4 w-4" /> Télécharger le PDF</a></Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
