import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { StatusBadge } from '@/components/StatusBadge'
import { ProcessingStatus } from '@/components/ProcessingStatus'
import { BenefitsList } from '@/components/BenefitsList'
import { EvidencePopover } from '@/components/EvidencePopover'
import { CollapsibleSection } from '@/components/CollapsibleSection'
import { formatCurrency, formatDate, categoryLabel, splitAlerts, UNCONFIRMED } from '@/lib/utils'
import Link from 'next/link'
import type { Tables } from '@/types/database'
import {
  MessageCircle, AlertTriangle, TrendingUp, Phone, Mail, Globe,
  Calendar, DollarSign, User, RefreshCw, Info
} from 'lucide-react'
import { DeleteContractButton } from '@/components/DeleteContractButton'
import { EditContractButton } from '@/components/EditContractButton'
import { AddDocumentButton } from '@/components/AddDocumentButton'

const PROCESSING_STATUSES = ['uploaded', 'ocr_processing', 'ocr_done', 'extracting']

type Contract = Tables<'contracts'>
type EvidenceSnippet = Tables<'evidence_snippets'>
type Benefit = Tables<'benefits'>
type Alert = Tables<'alerts'>

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: contract }, { data: benefits }, { data: alerts }, { data: evidenceSnippets }] = await Promise.all([
    supabase.from('contracts').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('benefits').select('*').eq('contract_id', id).order('sort_order'),
    supabase.from('alerts').select('*').eq('contract_id', id).eq('status', 'open'),
    supabase.from('evidence_snippets').select('*').eq('contract_id', id),
  ])

  if (!contract) notFound()

  const isProcessing = PROCESSING_STATUSES.includes(contract.status)
  const isReady = contract.status === 'ready' || contract.status === 'needs_review'
  const { actionable: actionableAlerts, notes } = splitAlerts(alerts)

  function getSnippet(fieldKey: string): EvidenceSnippet | null {
    return evidenceSnippets?.find(e => e.field_key === fieldKey) ?? null
  }

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <StatusBadge status={contract.status} />
            <span className="text-xs text-ink-faint bg-surface border border-line rounded-full px-2.5 py-0.5">
              {categoryLabel(contract.category)}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-ink mt-2">{contract.contract_display_name}</h1>
          {contract.provider_name && (
            <p className="text-ink-muted mt-0.5">{contract.provider_name}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
          <DeleteContractButton contractId={id} />
          <AddDocumentButton contractId={id} />
          {isReady && <EditContractButton contract={contract} />}
          <Link
            href={`/app/chat?contractId=${id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet transition-colors"
          >
            <MessageCircle className="h-4 w-4" />
            Consultar al asistente
          </Link>
        </div>
      </div>

      {/* Processing state */}
      {isProcessing && (
        <div className="mb-8">
          <ProcessingStatus contractId={id} initialStatus={contract.status} />
        </div>
      )}

      {/* El procesamiento falló: mensaje claro y qué hacer (GOTU-3) */}
      {contract.status === 'error' && (
        <div className="mb-6 rounded-xl border border-red-100 bg-red-50 p-4 flex gap-3">
          <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-medium text-ink">No pudimos leer tu contrato</p>
            <p className="text-xs text-ink-muted mt-0.5">
              {contract.error_message ?? 'Ocurrió un problema al analizar el archivo.'} Puedes intentarlo de nuevo con{' '}
              <strong>Agregar documento</strong> o eliminar este contrato y volver a subirlo.
            </p>
          </div>
        </div>
      )}

      {/* Alertas reales (alzas, fechas límite, renovaciones). Las condiciones
          del contrato van en "Para tener en cuenta", en tono neutro (GOTU-1). */}
      {actionableAlerts.length > 0 && (
        <div className="mb-6 space-y-2">
          {actionableAlerts.map((alert: Alert) => (
            <div key={alert.id} className={`flex items-start gap-3 rounded-xl border p-4 ${
              alert.severity === 'high' ? 'bg-red-50 border-red-100' :
              alert.severity === 'med' ? 'bg-amber-50 border-amber-100' : 'bg-lavender border-lavender-deep'
            }`}>
              <AlertTriangle className={`h-4 w-4 mt-0.5 flex-shrink-0 ${
                alert.severity === 'high' ? 'text-red-500' :
                alert.severity === 'med' ? 'text-amber-500' : 'text-violet'
              }`} />
              <div>
                <p className="text-sm font-medium text-ink">{alert.title}</p>
                <p className="text-xs text-ink-muted mt-0.5">{alert.message}</p>
                {alert.due_date && (
                  <p className="text-xs text-ink-muted mt-1">Fecha: {formatDate(alert.due_date)}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isReady && (
        <ContractTabs contract={contract} benefits={benefits ?? []} notes={notes} getSnippet={getSnippet} />
      )}
    </div>
  )
}

function ContractTabs({
  contract,
  benefits,
  notes,
  getSnippet,
}: {
  contract: Contract
  benefits: Benefit[]
  notes: Alert[]
  getSnippet: (key: string) => EvidenceSnippet | null
}) {
  // Solo se enlaza un portal si el documento trae una URL completa (GOTU-2)
  const claimsUrl = contract.claims_url && /^https?:\/\/[^\s]+\.[^\s]+$/i.test(contract.claims_url.trim())
    ? contract.claims_url.trim()
    : null

  return (
    <div className="space-y-4">
      {/* Summary */}
      <CollapsibleSection title="Resumen" defaultOpen>
        {contract.ai_summary_simple && (
          <p className="text-sm text-ink-soft leading-relaxed mb-5 p-4 bg-lavender rounded-lg border border-lavender-deep">
            {contract.ai_summary_simple}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: 'Costo mensual', value: formatCurrency(contract.monthly_cost, contract.monthly_cost_currency), icon: DollarSign, fieldKey: 'monthly_cost' },
            { label: 'Inicio de vigencia', value: formatDate(contract.effective_date), icon: Calendar, fieldKey: 'effective_date' },
            { label: 'Término / Renovación', value: formatDate(contract.renewal_date ?? contract.end_date), icon: RefreshCw, fieldKey: 'renewal_date' },
            { label: 'Titular', value: contract.policyholder_name ?? UNCONFIRMED, icon: User, fieldKey: 'policyholder_name' },
          ].map(({ label, value, icon: Icon, fieldKey }) => {
            const snippet = getSnippet(fieldKey)
            return (
              <div key={label} className="flex items-start gap-3 p-3 rounded-lg bg-surface">
                <Icon className="h-4 w-4 text-ink-faint mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs text-ink-muted">{label}</p>
                  {snippet ? (
                    <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey={fieldKey}>
                      <span className="text-sm font-medium text-ink">{value}</span>
                    </EvidencePopover>
                  ) : (
                    <p className="text-sm font-medium text-ink">{value}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {Array.isArray(contract.missing_fields) && contract.missing_fields.length > 0 && (
          <div className="mt-4 rounded-lg bg-surface border border-line p-3 flex gap-2">
            <Info className="h-4 w-4 text-ink-faint flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-ink-soft mb-0.5">Datos sin confirmar (no aparecen en el documento):</p>
              <p className="text-xs text-ink-muted">{(contract.missing_fields as string[]).join(', ')}</p>
              <p className="text-xs text-ink-muted mt-1">Si los conoces, puedes completarlos con el botón <strong>Editar</strong>.</p>
            </div>
          </div>
        )}

        {Array.isArray(contract.missing_references) && contract.missing_references.length > 0 && (
          <div className="mt-3 rounded-lg bg-lavender border border-lavender-deep p-3 flex gap-2">
            <Info className="h-4 w-4 text-violet flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-indigo mb-0.5">Para un análisis más completo</p>
              <p className="text-xs text-violet">
                Este contrato menciona otros documentos: {(contract.missing_references as string[]).join(', ')}.
                Si los tienes, puedes adjuntarlos con <strong>Agregar documento</strong>. No es obligatorio.
              </p>
            </div>
          </div>
        )}
      </CollapsibleSection>

      {/* Condiciones informativas: tono neutro, cerradas al cargar (GOTU-1) */}
      {notes.length > 0 && (
        <CollapsibleSection title="Para tener en cuenta" badge={`${notes.length}`}>
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="flex items-start gap-2.5">
                <Info className="h-4 w-4 text-ink-faint flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-ink-soft">{note.title}</p>
                  <p className="text-xs text-ink-muted mt-0.5">{note.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </CollapsibleSection>
      )}

      {/* Key Points */}
      <CollapsibleSection title="Puntos Clave">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Copago */}
          {(() => {
            const snippet = getSnippet('copay')
            const value = contract.copay_summary ?? UNCONFIRMED
            return (
              <div className="rounded-lg border border-line p-3">
                <p className="text-xs font-medium text-ink-muted mb-1.5">Copago</p>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="copay">
                    <span className="text-sm text-ink-soft">{value}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{value}</p>}
              </div>
            )
          })()}

          {/* Deducible */}
          {(() => {
            const snippet = getSnippet('deductible')
            const value = contract.deductible_summary ?? UNCONFIRMED
            return (
              <div className="rounded-lg border border-line p-3">
                <p className="text-xs font-medium text-ink-muted mb-1.5">Deducible</p>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="deductible">
                    <span className="text-sm text-ink-soft">{value}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{value}</p>}
              </div>
            )
          })()}

          {/* Reajuste */}
          {(() => {
            const snippet = getSnippet('price_adjustment')
            // null = el documento no lo dice → "Sin confirmar", no "no tiene" (GOTU-2)
            let displayValue = contract.price_adjustment_clause === false
              ? 'El documento no menciona reajuste'
              : UNCONFIRMED
            let badgeEl = null
            if (contract.explicit_increase) {
              displayValue = contract.explicit_increase_rate != null
                ? `Alza de ${contract.explicit_increase_rate}%${contract.explicit_increase_date ? ` el ${formatDate(contract.explicit_increase_date)}` : ''}`
                : 'Alza informada (porcentaje sin confirmar)'
              badgeEl = (
                <span className="inline-flex items-center gap-1 text-xs bg-red-100 text-red-700 rounded-full px-2 py-0.5">
                  <TrendingUp className="h-3 w-3" /> Alza detectada
                </span>
              )
            } else if (contract.price_adjustment_clause) {
              displayValue = 'Cláusula de reajuste presente (sin monto explícito)'
              badgeEl = (
                <span className="inline-flex items-center gap-1 text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">
                  <TrendingUp className="h-3 w-3" /> Reajuste posible
                </span>
              )
            }
            return (
              <div className="rounded-lg border border-line p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <p className="text-xs font-medium text-ink-muted">Reajuste de precio</p>
                  {badgeEl}
                </div>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="price_adjustment">
                    <span className="text-sm text-ink-soft">{displayValue}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{displayValue}</p>}
              </div>
            )
          })()}

          {/* Cancelación */}
          {(() => {
            const snippet = getSnippet('cancellation')
            const value = contract.cancellation_summary ?? UNCONFIRMED
            return (
              <div className="rounded-lg border border-line p-3">
                <p className="text-xs font-medium text-ink-muted mb-1.5">Cancelación</p>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="cancellation">
                    <span className="text-sm text-ink-soft">{value}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{value}</p>}
              </div>
            )
          })()}

          {/* Reembolso */}
          {(() => {
            const snippet = getSnippet('reimbursement')
            const value = contract.reimbursement_summary ?? UNCONFIRMED
            return (
              <div className="rounded-lg border border-line p-3">
                <p className="text-xs font-medium text-ink-muted mb-1.5">Cómo reclamar</p>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="reimbursement">
                    <span className="text-sm text-ink-soft">{value}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{value}</p>}
              </div>
            )
          })()}

          {/* Privacidad */}
          {(() => {
            const snippet = getSnippet('privacy')
            const value = contract.privacy_summary ?? UNCONFIRMED
            return (
              <div className="rounded-lg border border-line p-3">
                <p className="text-xs font-medium text-ink-muted mb-1.5">Privacidad</p>
                {snippet ? (
                  <EvidencePopover snippet={snippet.snippet} page={snippet.page} fieldKey="privacy">
                    <span className="text-sm text-ink-soft">{value}</span>
                  </EvidencePopover>
                ) : <p className="text-sm text-ink-soft">{value}</p>}
              </div>
            )
          })()}
        </div>
      </CollapsibleSection>

      {/* Coberturas */}
      <CollapsibleSection title="Coberturas" badge={benefits.length > 0 ? `${benefits.length}` : undefined} defaultOpen={benefits.length > 0}>
        {benefits.length > 0 ? (
          <BenefitsList benefits={benefits} />
        ) : (
          <p className="text-sm text-ink-muted text-center py-6">No se detectaron coberturas individuales en este contrato.</p>
        )}
      </CollapsibleSection>

      {/* Legal */}
      <CollapsibleSection title="Legal y Contacto">
        <div className="space-y-4">
          {(contract.cancellation_summary || contract.cancellation_notice_days) && (
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1">Cancelación</p>
              <p className="text-sm text-ink-soft">{contract.cancellation_summary}</p>
              {contract.cancellation_notice_days && (
                <p className="text-xs text-ink-muted mt-0.5">Aviso previo: {contract.cancellation_notice_days} días</p>
              )}
            </div>
          )}

          {(contract.claims_phone || contract.claims_email || claimsUrl) && (
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1">Canales de reclamo / siniestro</p>
              <div className="flex flex-wrap gap-3">
                {contract.claims_phone && (
                  <a href={`tel:${contract.claims_phone}`} className="inline-flex items-center gap-1.5 text-sm text-violet hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {contract.claims_phone}
                  </a>
                )}
                {contract.claims_email && (
                  <a href={`mailto:${contract.claims_email}`} className="inline-flex items-center gap-1.5 text-sm text-violet hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {contract.claims_email}
                  </a>
                )}
                {claimsUrl && (
                  <a href={claimsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-violet hover:underline">
                    <Globe className="h-3.5 w-3.5" /> Portal web
                  </a>
                )}
              </div>
            </div>
          )}

          {Array.isArray(contract.exclusions) && contract.exclusions.length > 0 && (
            <div>
              <p className="text-xs font-medium text-ink-muted mb-2">Exclusiones</p>
              <ul className="space-y-1">
                {(contract.exclusions as Array<{ description: string }>).map((ex, i) => (
                  <li key={i} className="text-xs text-ink-muted flex items-start gap-2">
                    <span className="text-lavender-deep mt-0.5">•</span>
                    {ex.description}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CollapsibleSection>
    </div>
  )
}
