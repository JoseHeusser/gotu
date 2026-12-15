/**
 * Mensajes claros cuando falla una subida (GOTU-3). Se usan en "Subir
 * contrato" y en "Agregar documento".
 */

export const UPLOAD_NETWORK_ERROR =
  'No pudimos subir tu archivo porque se cortó la conexión. Revisa tu internet e inténtalo de nuevo.'

/** Traduce una respuesta fallida de las rutas de subida a un mensaje para la persona. */
export async function uploadErrorMessage(res: Response): Promise<string> {
  // Vercel rechaza cuerpos grandes antes de llegar a la ruta, con una respuesta que no es JSON.
  if (res.status === 413) {
    return 'El archivo es demasiado pesado para subirlo. Prueba con un PDF más liviano (por ejemplo, comprimido o con menos páginas) o súbelo en partes.'
  }
  if (res.status === 401) {
    return 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.'
  }

  const data = (await res.json().catch(() => null)) as { error?: string } | null
  if (data?.error) return data.error

  if (res.status >= 500) {
    return 'No pudimos subir tu archivo por un problema de nuestro lado. Espera unos minutos e inténtalo de nuevo.'
  }
  return 'No pudimos subir tu archivo. Revisa que sea PDF, JPG, PNG o WEBP e inténtalo de nuevo.'
}
