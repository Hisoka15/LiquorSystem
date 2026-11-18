import { Input } from './input'
import { Label } from './label'

// Campo con etiqueta visible y error asociado (aria-invalid + aria-describedby) para lectores de pantalla.
export function Field({ label, name, error, className = '', ...props }) {
  const errorId = `${name}-error`
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error && <p id={errorId} className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
