import { useState, useEffect, useCallback, useRef } from 'react';
import { MdAddShoppingCart } from 'react-icons/md';
import { IngredientCard } from '../components/ingredients/IngredientCard';
import { PurchaseModal } from '../components/ingredients/PurchaseModal';
import { IngredientFormModal } from '../components/ingredients/IngredientFormModal';
import { SearchBar } from '../components/common/SearchBar';
import { Pagination } from '../components/common/Pagination';
import { ingredientsService } from '../services/ingredients.service';
import { isAbortError } from '../utils/api-cancellation';
import type { Ingredient, RegisterPurchasePayload } from '../types/ingredient.types';

export function IngredientsPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);
  const [error, setError] = useState('');
  // Aborts the in-flight list request whenever a new one starts, so a slow
  // response for an old search can never overwrite the newest results.
  const abortRef = useRef<AbortController | null>(null);

  const limit = 10;

  const fetchIngredients = useCallback(
    async (override?: { page?: number; search?: string }) => {
      const effectivePage = override?.page ?? page;
      const effectiveSearch = override?.search ?? search;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const res = await ingredientsService.list(
          { page: effectivePage, limit, search: effectiveSearch || undefined },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setIngredients(res.data);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setError('');
      } catch (e) {
        if (isAbortError(e) || controller.signal.aborted) return;
        setError(
          e instanceof Error ? e.message : 'Error al cargar los ingredientes',
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },
    [page, search],
  );

  const fetchAllIngredients = useCallback(async () => {
    try {
      // The server caps list limits at 1000 (server utils/pagination) —
      // ask for exactly that and surface truncation instead of silently
      // missing items in the purchase autocomplete.
      const res = await ingredientsService.list({ limit: 1000 });
      if (res.total > res.data.length) {
        console.warn(
          `Lista de ingredientes truncada: ${res.data.length} de ${res.total} (tope 1000)`,
        );
      }
      setAllIngredients(res.data);
    } catch (e) {
      // The full list only feeds the purchase modal's autocomplete — a
      // failure must not break the page.
      console.error('Error al cargar todos los ingredientes:', e);
    }
  }, []);

  useEffect(() => {
    fetchAllIngredients();
  }, [fetchAllIngredients]);

  useEffect(() => {
    const timer = setTimeout(fetchIngredients, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [fetchIngredients, search]);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleEditSubmit = async (payload: any) => {
    if (!editingIngredient) return;
    await ingredientsService.update(editingIngredient._id, payload);
    setEditingIngredient(null);
    fetchIngredients();
    fetchAllIngredients();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Eliminar este ingrediente?')) return;
    await ingredientsService.delete(id);
    fetchIngredients();
  };

  const handlePurchase = async (payload: RegisterPurchasePayload) => {
    await ingredientsService.registerPurchase(payload);
    setPage(1);
    setSearch('');
    // Explicit params: the fetchIngredients captured in this closure still
    // sees the OLD page/search — state updates only apply on the next
    // render, so calling it bare would reload with stale filters.
    await Promise.all([
      fetchIngredients({ page: 1, search: '' }),
      fetchAllIngredients(),
    ]);
  };

  return (
    <div style={{ paddingBottom: '150px' }}>
      {/* Header */}
      <div
        style={{
          background: 'var(--color-secondary)',
          padding: 'var(--space-xl) var(--space-lg) var(--space-lg)',
          paddingTop: 'calc(var(--space-xl) + env(safe-area-inset-top))',
        }}
      >
        <h1
          style={{
            fontFamily: 'var(--font-headline)',
            fontSize: '1.75rem',
            color: 'var(--color-on-primary)',
            margin: '0 0 var(--space-md)',
          }}
        >
          Ingredientes
        </h1>
        <SearchBar
          value={search}
          onChange={handleSearch}
          placeholder="Buscar ingrediente..."
        />
      </div>

      {/* Content */}
      <div style={{ padding: 'var(--space-lg)' }}>
        {/* Count */}
        {!loading && (
          <p
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: '0.8rem',
              color: 'var(--color-text-secondary)',
              margin: '0 0 var(--space-md)',
            }}
          >
            {total} {total === 1 ? 'ingrediente' : 'ingredientes'}
            {search && ` para "${search}"`}
          </p>
        )}

        {error && (
          <p
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: '0.85rem',
              color: 'var(--color-error, #ef4444)',
              margin: '0 0 var(--space-md)',
            }}
          >
            {error}
          </p>
        )}

        {/* List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-2xl)', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-body)' }}>
            Cargando...
          </div>
        ) : ingredients.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: 'var(--space-2xl)',
              color: 'var(--color-text-secondary)',
              fontFamily: 'var(--font-body)',
            }}
          >
            {search
              ? `No se encontraron ingredientes para "${search}"`
              : 'Aún no hay ingredientes. Registrá tu primera compra.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
            {ingredients.map((ingredient) => (
              <IngredientCard
                key={ingredient._id}
                ingredient={ingredient}
                onEditRequest={setEditingIngredient}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* FAB */}
      <button
        onClick={() => setModalOpen(true)}
        style={{
          position: 'fixed',
          bottom: 'calc(72px + var(--space-lg))',
          right: 'var(--space-lg)',
          background: 'var(--color-primary)',
          color: 'var(--color-on-primary)',
          border: 'none',
          borderRadius: 'var(--radius-full)',
          padding: 'var(--space-md) var(--space-lg)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-sm)',
          boxShadow: '0 4px 16px rgba(188, 108, 37, 0.4)',
          cursor: 'pointer',
          fontFamily: 'var(--font-body)',
          fontSize: '0.9rem',
          fontWeight: 600,
          zIndex: 50,
        }}
      >
        <MdAddShoppingCart size={20} />
        Registrar Compra
      </button>

      <PurchaseModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handlePurchase}
        existingIngredients={allIngredients}
      />

      <IngredientFormModal
        isOpen={!!editingIngredient}
        onClose={() => setEditingIngredient(null)}
        initialData={editingIngredient}
        onSubmit={handleEditSubmit}
      />
    </div>
  );
}
