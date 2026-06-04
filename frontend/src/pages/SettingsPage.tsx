// ============================================================
// SettingsPage — Categorias + Gestão de Usuários (admin)
// ============================================================

import { useEffect, useState } from 'react';
import { useCategories }       from '@/hooks/useCategories';
import { categoryService }     from '@/services/categoryService';
import { userService }         from '@/services/userService';
import type { UserInfo, CreateUserInput } from '@/services/userService';
import type { CategoryType }   from '@/types/category';
import {
  Plus, Trash2, Tag, Check, X,
  Users, UserPlus, ArrowRightLeft, Shield,
} from 'lucide-react';

type Tab = 'categories' | 'users';

// ---- NewCategoryForm ----
function NewCategoryForm({ type, onCreated }: { type: CategoryType; onCreated: () => void }) {
  const [name, setName]     = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [open, setOpen]     = useState(false);

  async function handleSave() {
    if (name.trim().length < 2) { setError('Mínimo de 2 caracteres.'); return; }
    setSaving(true); setError(null);
    try {
      await categoryService.create({ name: name.trim(), type });
      setName(''); setOpen(false); onCreated();
    } catch { setError('Erro ao criar categoria.'); }
    finally { setSaving(false); }
  }

  if (!open) return (
    <button onClick={() => setOpen(true)} style={{
      display: 'flex', alignItems: 'center', gap: 6, width: '100%',
      padding: '12px 16px', background: 'rgba(255,255,255,0.03)',
      border: '1.5px dashed var(--color-border-medium)',
      borderRadius: 10, color: 'var(--color-text-muted)',
      fontSize: '0.82rem', cursor: 'pointer', justifyContent: 'center',
    }}>
      <Plus size={14} /> Nova categoria
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px',
      borderRadius: 10, border: '1.5px dashed var(--color-border-active)',
      background: 'var(--color-accent-dim)' }}>
      <input type="text" placeholder="Nome da categoria..." value={name}
        onChange={e => setName(e.target.value)} autoFocus maxLength={60}
        onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setOpen(false); }}
        style={{ width: '100%', padding: '10px 14px', background: 'var(--color-bg-input)',
          border: '1px solid var(--color-border-medium)', borderRadius: 8,
          color: 'var(--color-text-primary)', fontSize: '0.875rem', outline: 'none' }} />
      {error && <p style={{ fontSize: '0.75rem', color: 'var(--color-expense)', margin: 0 }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button onClick={() => { setOpen(false); setName(''); setError(null); }}
          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px',
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)',
            borderRadius: 8, color: 'var(--color-text-muted)', fontSize: '0.78rem', cursor: 'pointer' }}>
          <X size={13} /> Cancelar
        </button>
        <button onClick={handleSave} disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 14px',
            background: 'var(--color-accent)', border: 'none', borderRadius: 8,
            color: '#fff', fontSize: '0.78rem', cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1 }}>
          <Check size={13} /> {saving ? 'Salvando...' : 'Criar'}
        </button>
      </div>
    </div>
  );
}

// ---- UserCreateForm ----
function UserCreateForm({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen]     = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [form, setForm]     = useState<CreateUserInput>({
    name: '', email: '', password: '', is_admin: false,
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSave() {
    if (!form.name || !form.email || !form.password) {
      setError('Preencha todos os campos.'); return;
    }
    if (form.password.length < 6) { setError('Senha mínima de 6 caracteres.'); return; }
    setSaving(true); setError(null);
    try {
      await userService.createUser(form);
      setForm({ name: '', email: '', password: '', is_admin: false });
      setOpen(false); onCreated();
    } catch { setError('Erro ao criar usuário. E-mail já em uso?'); }
    finally { setSaving(false); }
  }

  const inputStyle = {
    width: '100%', padding: '10px 14px', background: 'var(--color-bg-input)',
    border: '1px solid var(--color-border-medium)', borderRadius: 8,
    color: 'var(--color-text-primary)', fontSize: '0.875rem', outline: 'none',
  };

  if (!open) return (
    <button onClick={() => setOpen(true)} style={{
      display: 'flex', alignItems: 'center', gap: 6, width: '100%',
      padding: '12px 16px', background: 'rgba(255,255,255,0.03)',
      border: '1.5px dashed var(--color-border-medium)',
      borderRadius: 10, color: 'var(--color-text-muted)',
      fontSize: '0.82rem', cursor: 'pointer', justifyContent: 'center',
    }}>
      <UserPlus size={14} /> Novo usuário
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '16px',
      borderRadius: 12, border: '1.5px dashed var(--color-border-active)',
      background: 'var(--color-accent-dim)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>Nome</label>
          <input name="name" value={form.name} onChange={handleChange} placeholder="João Silva" style={inputStyle} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>E-mail</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="joao@email.com" style={inputStyle} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>Senha</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} placeholder="Mínimo 6 caracteres" style={inputStyle} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 20 }}>
          <input name="is_admin" type="checkbox" checked={form.is_admin} onChange={handleChange}
            style={{ width: 16, height: 16, accentColor: 'var(--color-accent)', cursor: 'pointer' }} />
          <label style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
            Administrador
          </label>
        </div>
      </div>
      {error && <p style={{ fontSize: '0.75rem', color: 'var(--color-expense)', margin: 0 }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button onClick={() => { setOpen(false); setError(null); }}
          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px',
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border)',
            borderRadius: 8, color: 'var(--color-text-muted)', fontSize: '0.78rem', cursor: 'pointer' }}>
          <X size={13} /> Cancelar
        </button>
        <button onClick={handleSave} disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 16px',
            background: 'var(--color-accent)', border: 'none', borderRadius: 8,
            color: '#fff', fontSize: '0.78rem', cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1 }}>
          <Check size={13} /> {saving ? 'Criando...' : 'Criar usuário'}
        </button>
      </div>
    </div>
  );
}

// ---- ImportForm ----
function ImportForm({ users }: { users: UserInfo[] }) {
  const [fromID, setFromID]   = useState('');
  const [toID, setToID]       = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult]   = useState<string | null>(null);
  const [error, setError]     = useState<string | null>(null);

  async function handleImport() {
    if (!fromID || !toID)       { setError('Selecione os dois usuários.'); return; }
    if (fromID === toID)        { setError('Origem e destino não podem ser iguais.'); return; }
    if (!window.confirm(`Copiar todos os dados de "${users.find(u=>u.id===fromID)?.name}" para "${users.find(u=>u.id===toID)?.name}"?\n\nEsta ação não pode ser desfeita.`)) return;

    setLoading(true); setError(null); setResult(null);
    try {
      const imported = await userService.importData(fromID, toID);
      setResult(`✅ ${imported} transações importadas com sucesso.`);
    } catch { setError('Erro ao importar dados.'); }
    finally { setLoading(false); }
  }

  const selectStyle = {
    width: '100%', padding: '10px 14px', background: 'var(--color-bg-input)',
    border: '1px solid var(--color-border-medium)', borderRadius: 8,
    color: 'var(--color-text-primary)', fontSize: '0.875rem', outline: 'none',
    appearance: 'none' as const, cursor: 'pointer',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', margin: 0, lineHeight: 1.5 }}>
        Copia transações, categorias e metas de um usuário para outro. Os dados existentes do destino são mantidos.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'end', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>Origem (copiar de)</label>
          <select value={fromID} onChange={e => setFromID(e.target.value)} style={selectStyle}>
            <option value="">Selecione...</option>
            {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
          </select>
        </div>
        <div style={{ paddingBottom: 10, color: 'var(--color-text-muted)' }}>
          <ArrowRightLeft size={18} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--color-text-muted)' }}>Destino (copiar para)</label>
          <select value={toID} onChange={e => setToID(e.target.value)} style={selectStyle}>
            <option value="">Selecione...</option>
            {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
          </select>
        </div>
      </div>
      {error  && <p style={{ fontSize: '0.78rem', color: 'var(--color-expense)', background: 'var(--color-expense-bg)', border: '1px solid var(--color-expense-border)', borderRadius: 8, padding: '8px 12px', margin: 0 }}>{error}</p>}
      {result && <p style={{ fontSize: '0.78rem', color: 'var(--color-income)', background: 'var(--color-income-bg)', border: '1px solid var(--color-income-border)', borderRadius: 8, padding: '8px 12px', margin: 0 }}>{result}</p>}
      <button onClick={handleImport} disabled={loading || !fromID || !toID}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          padding: '10px 20px', background: loading ? 'var(--color-bg-elevated)' : 'var(--color-accent)',
          border: 'none', borderRadius: 50, color: '#fff', fontWeight: 600, fontSize: '0.82rem',
          cursor: (loading || !fromID || !toID) ? 'not-allowed' : 'pointer',
          opacity: (loading || !fromID || !toID) ? 0.5 : 1 }}>
        <ArrowRightLeft size={14} /> {loading ? 'Importando...' : 'Importar dados'}
      </button>
    </div>
  );
}

// ---- SettingsPage ----
export function SettingsPage() {
  const { categories, isLoading, refetch } = useCategories();
  const [activeTab, setActiveTab]       = useState<Tab>('categories');
  const [catType, setCatType]           = useState<CategoryType>('expense');
  const [deletingId, setDeletingId]     = useState<string | null>(null);
  const [users, setUsers]               = useState<UserInfo[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const displayed = categories.filter(c => c.type === catType);

  useEffect(() => {
    if (activeTab === 'users') loadUsers();
  }, [activeTab]);

  async function loadUsers() {
    setUsersLoading(true);
    try { setUsers(await userService.listUsers()); }
    catch { /* usuário pode não ser admin — silencia */ }
    finally { setUsersLoading(false); }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Remover a categoria "${name}"?`)) return;
    setDeletingId(id);
    try { await categoryService.delete(id); await refetch(); }
    finally { setDeletingId(null); }
  }

  const tabBase: React.CSSProperties = {
    flex: 1, padding: '8px', borderRadius: 8,
    fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', border: 'none',
    transition: 'all 0.15s ease', textAlign: 'center' as const,
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1,
      gap: 24, padding: 32, width: '100%', color: 'var(--color-text-primary)' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.03em',
          color: 'var(--color-text-primary)', margin: 0 }}>Configurações</h1>
        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
          Gerencie categorias e usuários do sistema
        </p>
      </div>

      {/* Tabs principais */}
      <div style={{ display: 'flex', gap: 3, background: 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border)', borderRadius: 50, padding: 3, maxWidth: 400 }}>
        {([
          { key: 'categories', label: 'Categorias', icon: <Tag size={14} /> },
          { key: 'users',      label: 'Usuários',   icon: <Users size={14} /> },
        ] as { key: Tab; label: string; icon: React.ReactNode }[]).map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
            ...tabBase,
            background  : activeTab === t.key ? 'var(--color-accent)' : 'transparent',
            color       : activeTab === t.key ? '#fff' : 'var(--color-text-muted)',
            boxShadow   : activeTab === t.key ? 'var(--shadow-accent)' : 'none',
          }}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {/* ======== ABA: CATEGORIAS ======== */}
      {activeTab === 'categories' && (
        <div style={{ background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
          borderRadius: 20, padding: 24, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 800 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Tag size={16} style={{ color: 'var(--color-accent-light)' }} />
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Categorias</h2>
          </div>
          {/* Sub-tabs despesa/receita */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4,
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--color-border-medium)',
            borderRadius: 10, padding: 3 }}>
            {(['expense', 'income'] as CategoryType[]).map(t => (
              <button key={t} onClick={() => setCatType(t)} style={{
                ...tabBase,
                background  : catType === t ? 'var(--color-accent-dim)' : 'transparent',
                color       : catType === t ? 'var(--color-accent-light)' : 'var(--color-text-muted)',
                border      : catType === t ? '1px solid rgba(130,10,209,0.25)' : '1px solid transparent',
              }}>
                {t === 'expense' ? 'Despesas' : 'Receitas'}
              </button>
            ))}
          </div>
          {/* Lista */}
          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 48, borderRadius: 10,
                  animationDelay: `${i*0.06}s` }} />
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {displayed.length === 0 && (
                <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)',
                  textAlign: 'center', padding: '24px 0', margin: 0 }}>
                  Nenhuma categoria encontrada.
                </p>
              )}
              {displayed.map(cat => (
                <div key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px 16px', borderRadius: 10, border: '1px solid var(--color-border)',
                  background: 'rgba(255,255,255,0.02)' }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border-medium)';
                    const btn = (e.currentTarget as HTMLElement).querySelector('button') as HTMLElement;
                    if (btn) btn.style.opacity = '1';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)';
                    const btn = (e.currentTarget as HTMLElement).querySelector('button') as HTMLElement;
                    if (btn) btn.style.opacity = '0';
                  }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: catType === 'expense' ? 'var(--color-expense)' : 'var(--color-income)' }} />
                  <span style={{ flex: 1, fontSize: '0.875rem', fontWeight: 500,
                    color: 'var(--color-text-primary)' }}>{cat.name}</span>
                  <button onClick={() => handleDelete(cat.id, cat.name)}
                    disabled={deletingId === cat.id}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: 26, height: 26, borderRadius: 6, color: 'var(--color-text-muted)',
                      border: 'none', background: 'transparent', cursor: 'pointer',
                      opacity: 0, transition: 'all 0.15s ease', fontSize: '0.75rem' }}
                    onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.background = 'var(--color-expense-bg)'; el.style.color = 'var(--color-expense)'; }}
                    onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.background = 'transparent'; el.style.color = 'var(--color-text-muted)'; }}>
                    {deletingId === cat.id ? '...' : <Trash2 size={13} />}
                  </button>
                </div>
              ))}
            </div>
          )}
          <NewCategoryForm type={catType} onCreated={refetch} />
          <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', margin: 0, lineHeight: 1.5 }}>
            ⚠️ Remover uma categoria não altera as transações já classificadas com ela.
          </p>
        </div>
      )}

      {/* ======== ABA: USUÁRIOS ======== */}
      {activeTab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 800 }}>

          {/* Lista de usuários */}
          <div style={{ background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
            borderRadius: 20, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Users size={16} style={{ color: 'var(--color-accent-light)' }} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Usuários cadastrados</h2>
            </div>
            {usersLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 56, borderRadius: 10 }} />
                ))}
              </div>
            ) : users.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', textAlign: 'center',
                padding: '24px 0', margin: 0 }}>
                Nenhum usuário encontrado ou você não tem permissão de admin.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {users.map(u => (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 16px', borderRadius: 10, border: '1px solid var(--color-border)',
                    background: 'rgba(255,255,255,0.02)' }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10,
                      background: 'var(--color-accent-dim)', border: '1px solid rgba(130,10,209,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--color-accent-light)', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.875rem', fontWeight: 600,
                        color: 'var(--color-text-primary)' }}>{u.name}</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>{u.email}</span>
                    </div>
                    {u.is_admin && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '3px 10px', borderRadius: 50, fontSize: '0.65rem', fontWeight: 700,
                        background: 'var(--color-accent-dim)', border: '1px solid rgba(130,10,209,0.25)',
                        color: 'var(--color-accent-light)' }}>
                        <Shield size={10} /> Admin
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <UserCreateForm onCreated={loadUsers} />
          </div>

          {/* Importação de dados */}
          <div style={{ background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
            borderRadius: 20, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ArrowRightLeft size={16} style={{ color: 'var(--color-accent-light)' }} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Importar dados entre usuários</h2>
            </div>
            <ImportForm users={users} />
          </div>
        </div>
      )}
    </div>
  );
}
