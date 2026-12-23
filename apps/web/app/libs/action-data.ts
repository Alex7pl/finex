/** What a page's action answers to its dialogs. */
export interface ActionData {
  ok: boolean;
  message: string;
  /** El guardado, para dejarlo elegido. */
  id?: string;
  /** Categoría recién creada, para seleccionarla en el formulario. */
  category?: { id: string; name: string };
}
