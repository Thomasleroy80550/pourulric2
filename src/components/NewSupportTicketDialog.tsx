import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { MailPlus } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/SessionContextProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createOwnerSupportTicket } from "@/lib/order-ticket-api";

type NewSupportTicketDialogProps = {
  onTicketCreated: () => void;
};

export default function NewSupportTicketDialog({ onTicketCreated }: NewSupportTicketDialogProps) {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const email = session?.user.email;

  const sendTicket = useMutation({
    mutationFn: createOwnerSupportTicket,
    onSuccess: () => {
      setSubject("");
      setMessage("");
      setOpen(false);
      toast.success("Votre ticket a été transmis au support.");
      onTicketCreated();
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email || !subject.trim() || !message.trim() || sendTicket.isPending) return;
    sendTicket.mutate({ subject: subject.trim(), message: message.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (sendTicket.isPending) return;
      if (nextOpen) sendTicket.reset();
      setOpen(nextOpen);
    }}>
      <DialogTrigger asChild>
        <Button className="h-auto w-full rounded-2xl bg-hk-600 py-3.5 font-semibold text-white shadow-md hover:bg-hk-700">
          <MailPlus className="mr-2 h-5 w-5" aria-hidden="true" />
          Créer un ticket par e-mail
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>Nouveau ticket de support</DialogTitle>
          <DialogDescription>
            {email ? (
              <>Votre demande sera associée à l’adresse de votre compte : <strong className="break-all">{email}</strong>.</>
            ) : "Votre compte n’a pas d’adresse e-mail. Appelez le support pour envoyer votre demande."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit} aria-busy={sendTicket.isPending}>
          <div className="space-y-2">
            <Label htmlFor="support-ticket-subject">Objet</Label>
            <Input
              id="support-ticket-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              maxLength={150}
              required
              disabled={sendTicket.isPending || !email}
              className="text-base"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="support-ticket-message">Message</Label>
            <Textarea
              id="support-ticket-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={5}
              maxLength={10000}
              required
              disabled={sendTicket.isPending || !email}
              className="text-base"
            />
          </div>
          {sendTicket.isError && (
            <p role="alert" className="text-sm text-destructive">{sendTicket.error.message}</p>
          )}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" disabled={sendTicket.isPending} onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              className="bg-hk-600 text-white hover:bg-hk-700"
              disabled={!email || !subject.trim() || !message.trim() || sendTicket.isPending}
            >
              {sendTicket.isPending ? "Envoi en cours…" : "Envoyer au support"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
