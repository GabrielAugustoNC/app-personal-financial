import { useState, useRef } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { categoryService } from '@/services/categoryService';
import type { CategoryType } from '@/types/category';
import { Plus, Trash2, Tag, Check, X, Smile, Pencil, Settings } from 'lucide-react';
import { ICON_BANK, getCategoryIconById } from '@/utils/categoryIcons';
import type { IconBankEntry } from '@/utils/categoryIcons';

// ── Seletor de ícone ──────────────────────────────────────────────────────────

function IconPicker({
  value,
  categoryType,
  onChange,
}: {
  value        : string;
  categoryType : CategoryType;
  onChange     : (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const filtered = ICON_BANK.filter(
    e => e.group === 'both' || e.group === categoryType
  );

  const selectedEntry = ICON_BANK.find(e => e.id === value);

  return (
    <div style={{ position: 'relative' }}>
      {/* Botão que abre o picker */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        title="Escolher ícone"
        style={{
          display       : 'flex',
          alignItems    : 'center',
          gap           : 6,
          padding       : '8px 12px',
          background    : open
            ? 'var(--color-accent-dim)'
            : 'var(--color-bg-elevated)',
          border        : `1.5px solid ${open ? 'var(--color-border-active)' : 'var(--color-border-medium)'}`,
          borderRadius  : 10,
          color         : 'var(--color-text-primary)',
          fontSize      : '0.8rem',
          cursor        : 'pointer',
          whiteSpace    : 'nowrap',
          transition    : 'all 0.15s ease',
        }}
      >
        <span style={{ color: 'var(--color-accent-light)', display: 'flex' }}>
          {value ? getCategoryIconById(value, 15) : <Smile size={15} />}
        </span>
        <span style={{ color: 'var(--color-text-secondary)' }}>
          {selectedEntry ? selectedEntry.label : 'Ícone'}
        </span>
      </button>

      {/* Dropdown */}
      {open && (
        <>
          {/* Overlay transparente para fechar ao clicar fora */}
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 49 }}
            onClick={() => setOpen(false)}
          />
          <div style={{
            position      : 'absolute',
            top           : 'calc(100% + 6px)',
            left          : 0,
            zIndex        : 50,
            background    : 'var(--color-bg-modal)',
            border        : '1px solid var(--color-border-medium)',
            borderRadius  : 14,
            boxShadow     : '0 8px 32px rgba(0,0,0,0.4)',
            padding       : 12,
            width         : 'min(340px, 90vw)',
            maxHeight     : 320,
            overflowY     : 'auto',
          }}>
            <p style={{
              margin        : '0 0 8px',
              fontSize      : '0.65rem',
              fontWeight    : 700,
              textTransform : 'uppercase',
              letterSpacing : '0.08em',
              color         : 'var(--color-text-muted)',
            }}>
              Selecione um ícone
            </p>

            {/* Grid de ícones */}
            <div style={{
              display             : 'grid',
              gridTemplateColumns : 'repeat(auto-fill, minmax(44px, 1fr))',
              gap                 : 4,
            }}>
              {filtered.map((entry: IconBankEntry) => (
                <button
                  key={entry.id}
                  type="button"
                  title={entry.label}
                  onClick={() => { onChange(entry.id); setOpen(false); }}
                  style={{
                    display         : 'flex',
                    flexDirection   : 'column',
                    alignItems      : 'center',
                    justifyContent  : 'center',
                    padding         : '6px 4px',
                    borderRadius    : 8,
                    border          : `1.5px solid ${value === entry.id ? 'var(--color-accent-light)' : 'transparent'}`,
                    background      : value === entry.id
                      ? 'var(--color-accent-dim)'
                      : 'transparent',
                    color           : value === entry.id
                      ? 'var(--color-accent-light)'
                      : 'var(--color-text-muted)',
                    cursor          : 'pointer',
                    fontSize        : '0.55rem',
                    gap             : 2,
                    transition      : 'all 0.12s ease',
                  }}
                  onMouseEnter={e => {
                    if (value !== entry.id) {
                      (e.currentTarget as HTMLElement).style.background = 'var(--color-bg-elevated)';
                      (e.currentTarget as HTMLElement).style.color = 'var(--color-text-primary)';
                    }
                  }}
                  onMouseLeave={e => {
                    if (value !== entry.id) {
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                      (e.currentTarget as HTMLElement).style.color = 'var(--color-text-muted)';
                    }
                  }}
                >
                  {entry.icon(16)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Formulário de nova categoria ──────────────────────────────────────────────

function NewCategoryForm({ type, onCreated }: { type: CategoryType; onCreated: () => void }) {
  const [name, setName]     = useState('');
  const [iconId, setIconId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [open, setOpen]     = useState(false);

  async function handleSave() {
    if (name.trim().length < 2) { setError('Mínimo de 2 caracteres.'); return; }
    setSaving(true); setError(null);
    try {
      await categoryService.create({ name: name.trim(), type, icon: iconId || undefined });
      setName(''); setIconId(''); setOpen(false); onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar');
    } finally { setSaving(false); }
  }

  if (!open) return (
    <button onClick={() => setOpen(true)} style={{
      display: 'flex', alignItems: 'center', gap: 6,
      width: '100%', padding: '12px 16px',
      background: 'rgba(255,255,255,0.03)',
      border: '1.5px dashed var(--color-border-medium)',
      borderRadius: 10, color: 'var(--color-text-muted)',
      fontSize: '0.82rem', cursor: 'pointer', justifyContent: 'center',
    }}>
      <Plus size={14} /> Nova categoria
    </button>
  );

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 10,
      padding: '14px 16px', borderRadius: 10,
      border: '1.5px dashed var(--color-border-active)',
      background: 'var(--color-accent-dim)',
    }}>
      {/* Nome + ícone em linha */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        {/* Seletor de ícone */}
        <IconPicker value={iconId} categoryType={type} onChange={setIconId} />

        {/* Input nome */}
        <input
          type="text"
          placeholder="Nome da categoria..."
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setOpen(false); }}
          autoFocus maxLength={60}
          style={{
            flex: 1, padding: '10px 14px',
            background: 'var(--color-bg-input)',
            border: '1px solid var(--color-border-medium)',
            borderRadius: 8, color: 'var(--color-text-primary)',
            fontSize: '0.875rem', outline: 'none',
          }}
        />
      </div>

      {error && <p style={{ fontSize: '0.75rem', color: 'var(--color-expense)', margin: 0 }}>{error}</p>}

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button
          onClick={() => { setOpen(false); setName(''); setIconId(''); setError(null); }}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px',
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)',
            borderRadius: 8, color: 'var(--color-text-muted)', fontSize: '0.78rem', cursor: 'pointer',
          }}>
          <X size={13} /> Cancelar
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '6px 14px',
            background: 'var(--color-accent)', border: 'none',
            borderRadius: 8, color: '#fff', fontSize: '0.78rem',
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1,
          }}>
          <Check size={13} /> {saving ? 'Salvando...' : 'Criar'}
        </button>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export function SettingsPage() {
  const { categories, isLoading, refetch } = useCategories();
  const [activeTab, setActiveTab]   = useState<CategoryType>('expense');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [editName, setEditName]     = useState<string>('');
  const [editIcon, setEditIcon]     = useState<string>('');
  const [savingId, setSavingId]     = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const displayed = categories.filter(c => c.type === activeTab);

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Remover a categoria "${name}"? As transações existentes não serão alteradas.`)) return;
    setDeletingId(id);
    try { await categoryService.delete(id); await refetch(); }
    finally { setDeletingId(null); }
  }

  function openEdit(id: string, name: string, icon: string = '') {
    setEditingId(id);
    setEditName(name);
    setEditIcon(icon);
    setTimeout(() => { editInputRef.current?.select(); }, 40);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName('');
    setEditIcon('');
  }

  async function confirmEdit(id: string) {
    if (editName.trim().length < 2) return;
    setSavingId(id);
    try {
      await categoryService.update(id, { name: editName.trim(), icon: editIcon || undefined });
      await refetch();
      cancelEdit();
    } finally {
      setSavingId(null);
    }
  }

  function handleEditKeyDown(e: React.KeyboardEvent, id: string) {
    if (e.key === 'Enter')  confirmEdit(id);
    if (e.key === 'Escape') cancelEdit();
  }

  const tabBase: React.CSSProperties = {
    flex: 1, padding: '8px', borderRadius: 6,
    fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer', border: 'none',
    transition: 'all 0.15s ease', textAlign: 'center',
  };

  const iconBtnStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: 26, height: 26, borderRadius: 6,
    color: 'var(--color-text-muted)', border: 'none',
    background: 'transparent', cursor: 'pointer',
    transition: 'all 0.15s ease', fontSize: '0.75rem',
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', flex: 1,
      gap: 24, padding: 32, width: '100%',
      color: 'var(--color-text-primary)',
    }}>
      {/* Header */}
      <div>
        <h1 style={{
          fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.02em',
          color: 'var(--color-text-primary)', margin: 0,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ color: '#94A3B8', display: 'flex', alignItems: 'center' }}>
            <Settings size={22} />
          </span>
          Configurações
        </h1>
        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
          Gerencie as categorias do sistema
        </p>
      </div>

      {/* Card de categorias */}
      <div style={{
        background    : 'var(--color-bg-card)',
        border        : '1px solid var(--color-border)',
        borderRadius  : 14,
        padding       : '24px',
        display       : 'flex',
        flexDirection : 'column',
        gap           : 16,
        maxWidth      : 800,
      }}>
        {/* Card header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Tag size={16} style={{ color: 'var(--color-accent-light)' }} />
          <h2 style={{
            fontSize: '1rem', fontWeight: 600, margin: 0,
            color: 'var(--color-text-primary)',
          }}>
            Categorias
          </h2>
        </div>

        {/* Tabs */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid var(--color-border-medium)',
          borderRadius: 10, padding: 3,
        }}>
          {(['expense', 'income'] as CategoryType[]).map(t => (
            <button key={t} onClick={() => { setActiveTab(t); cancelEdit(); }} style={{
              ...tabBase,
              background : activeTab === t ? 'var(--color-accent-dim)' : 'transparent',
              color      : activeTab === t ? 'var(--color-accent-light)' : 'var(--color-text-muted)',
              border     : activeTab === t ? '1px solid rgba(124,106,247,0.25)' : '1px solid transparent',
            }}>
              {t === 'expense' ? 'Despesas' : 'Receitas'}
            </button>
          ))}
        </div>

        {/* Lista */}
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton"
                style={{ height: 48, borderRadius: 10, animationDelay: `${i * 0.06}s` }} />
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {displayed.length === 0 && (
              <p style={{
                fontSize: '0.82rem', color: 'var(--color-text-muted)',
                textAlign: 'center', padding: '24px 0', margin: 0,
              }}>
                Nenhuma categoria de {activeTab === 'expense' ? 'despesa' : 'receita'} encontrada.
              </p>
            )}
            {displayed.map(cat => {
              const isEditing = editingId === cat.id;
              const isSaving  = savingId  === cat.id;

              return (
                <div
                  key={cat.id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: isEditing ? '8px 12px' : '10px 16px',
                    borderRadius: 10,
                    border: `1px solid ${isEditing ? 'var(--color-border-active)' : 'var(--color-border)'}`,
                    background: isEditing ? 'var(--color-accent-dim)' : 'rgba(255,255,255,0.02)',
                    transition: 'border-color 0.15s ease, background 0.15s ease',
                  }}
                  onMouseEnter={e => {
                    if (isEditing) return;
                    (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border-medium)';
                    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.action-btn')
                      .forEach(el => el.style.opacity = '1');
                  }}
                  onMouseLeave={e => {
                    if (isEditing) return;
                    (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)';
                    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.action-btn')
                      .forEach(el => el.style.opacity = '0');
                  }}
                >
                  {/* Ícone */}
                  <span style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                    background: activeTab === 'expense' ? 'var(--color-expense-bg)' : 'var(--color-income-bg)',
                    color: activeTab === 'expense' ? 'var(--color-expense)' : 'var(--color-income)',
                  }}>
                    {getCategoryIconById(isEditing ? editIcon : cat.icon, 14)}
                  </span>

                  {/* Nome — input se editando, texto se não */}
                  {isEditing ? (
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => handleEditKeyDown(e, cat.id)}
                      maxLength={60}
                      disabled={isSaving}
                      style={{
                        flex: 1, padding: '7px 11px',
                        background: 'var(--color-bg-input)',
                        border: '1px solid var(--color-border-medium)',
                        borderRadius: 7, color: 'var(--color-text-primary)',
                        fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        flex: 1, fontSize: '0.875rem', fontWeight: 500,
                        color: 'var(--color-text-primary)', cursor: 'text',
                      }}
                      onDoubleClick={() => openEdit(cat.id, cat.name, cat.icon ?? '')}
                      title="Clique duplo ou botão lápis para editar"
                    >
                      {cat.name}
                    </span>
                  )}

                  {/* Botões de ação */}
                  {isEditing ? (
                    <>
                      {/* Seletor de ícone inline */}
                      <IconPicker value={editIcon} categoryType={activeTab} onChange={setEditIcon} />

                      <button
                        onClick={() => confirmEdit(cat.id)}
                        disabled={isSaving || editName.trim().length < 2}
                        style={{
                          ...iconBtnStyle,
                          color: 'var(--color-income)',
                          opacity: (isSaving || editName.trim().length < 2) ? 0.4 : 1,
                        }}
                        title="Confirmar (Enter)"
                      >
                        {isSaving ? '…' : <Check size={14} />}
                      </button>
                      <button
                        onClick={cancelEdit}
                        style={{ ...iconBtnStyle, color: 'var(--color-text-muted)' }}
                        title="Cancelar (Esc)"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Botão editar */}
                      <button
                        className="action-btn"
                        onClick={() => openEdit(cat.id, cat.name, cat.icon ?? '')}
                        style={{ ...iconBtnStyle, opacity: 0 }}
                        title="Editar nome"
                        onMouseEnter={e => {
                          const el = e.currentTarget as HTMLElement;
                          el.style.background = 'var(--color-accent-dim)';
                          el.style.color = 'var(--color-accent-light)';
                        }}
                        onMouseLeave={e => {
                          const el = e.currentTarget as HTMLElement;
                          el.style.background = 'transparent';
                          el.style.color = 'var(--color-text-muted)';
                        }}
                      >
                        <Pencil size={13} />
                      </button>

                      {/* Botão deletar */}
                      <button
                        className="action-btn"
                        onClick={() => handleDelete(cat.id, cat.name)}
                        disabled={deletingId === cat.id}
                        style={{ ...iconBtnStyle, opacity: 0 }}
                        title="Remover categoria"
                        onMouseEnter={e => {
                          const el = e.currentTarget as HTMLElement;
                          el.style.background = 'var(--color-expense-bg)';
                          el.style.color = 'var(--color-expense)';
                        }}
                        onMouseLeave={e => {
                          const el = e.currentTarget as HTMLElement;
                          el.style.background = 'transparent';
                          el.style.color = 'var(--color-text-muted)';
                        }}
                      >
                        {deletingId === cat.id ? '...' : <Trash2 size={13} />}
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <NewCategoryForm type={activeTab} onCreated={refetch} />

        <p style={{
          fontSize: '0.72rem', color: 'var(--color-text-muted)',
          margin: 0, lineHeight: 1.5,
        }}>
          ⚠️ Remover uma categoria não altera as transações já classificadas com ela.
        </p>
      </div>
    </div>
  );
}
