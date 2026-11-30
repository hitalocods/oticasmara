"use client";

import React, { useEffect, useState } from "react";
import {
  Button,
  FieldLabel,
  Input,
  Modal,
  Textarea,
} from "@/components/ui/Primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { maskCpf, maskPhone } from "@/lib/format";

export type CustomerRecord = {
  id: string;
  fullName: string;
  cpf: string | null;
  phone: string | null;
  birthDate: string | null;
  address: string | null;
  notes: string | null;
  createdAt?: string;
};

export function CustomerFormModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CustomerRecord | null;
  onSaved: (customer: CustomerRecord) => void;
}) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName(initial?.fullName || "");
    setCpf(initial?.cpf || "");
    setPhone(initial?.phone || "");
    setBirthDate(initial?.birthDate || "");
    setAddress(initial?.address || "");
    setNotes(initial?.notes || "");
  }, [open, initial]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast({ title: "Informe o nome completo.", variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const url = initial ? `/api/customers/${initial.id}` : "/api/customers";
      const method = initial ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          cpf: cpf.trim(),
          phone: phone.trim(),
          birthDate: birthDate.trim(),
          address: address.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Erro ao salvar cliente",
          description: data.error,
          variant: "error",
        });
        return;
      }

      toast({
        title: initial ? "Cliente atualizado!" : "Cliente cadastrado com sucesso!",
      });
      onSaved(data.customer);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? "Editar cliente" : "Novo cliente"}
      subtitle="Cadastro completo com proteção de dados pessoais (LGPD)"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldLabel label="Nome completo" required>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex.: Maria Aparecida Silva"
            autoFocus
          />
        </FieldLabel>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldLabel label="CPF">
            <Input
              value={cpf}
              onChange={(e) => setCpf(maskCpf(e.target.value))}
              placeholder="000.000.000-00"
            />
          </FieldLabel>
          <FieldLabel label="Telefone / WhatsApp">
            <Input
              value={phone}
              onChange={(e) => setPhone(maskPhone(e.target.value))}
              placeholder="(00) 00000-0000"
            />
          </FieldLabel>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldLabel label="Data de nascimento">
            <Input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </FieldLabel>
          <FieldLabel label="Endereço">
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Rua, número, bairro, cidade"
            />
          </FieldLabel>
        </div>

        <FieldLabel label="Observações">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferências de armação, observações gerais..."
          />
        </FieldLabel>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {initial ? "Salvar alterações" : "Cadastrar cliente"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
