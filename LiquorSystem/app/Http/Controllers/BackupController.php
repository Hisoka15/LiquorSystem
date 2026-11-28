<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

// Respaldos (mysqldump) y restauración (mysql) de la base de datos. Solo para backups.manage.
class BackupController extends Controller
{
    // Nombres generados por este controlador; también evita rutas fuera de la carpeta de respaldos.
    private const NAME_PATTERN = '/^[A-Za-z0-9_-]+\.sql$/';

    public function index(): JsonResponse
    {
        // Las copias de seguridad previas a una restauración no se listan: solo se listan las manuales.
        $backups = collect(File::files($this->directory()))
            ->filter(fn ($file) => preg_match(self::NAME_PATTERN, $file->getFilename())
                && ! str_contains($file->getFilename(), 'antes-de-restaurar'))
            ->sortByDesc(fn ($file) => $file->getMTime())
            ->values()
            ->map(fn ($file) => [
                'name' => $file->getFilename(),
                'size' => $file->getSize(),
                'created_at' => date('c', $file->getMTime()),
            ]);

        return response()->json(['success' => true, 'data' => $backups]);
    }

    public function store(): JsonResponse
    {
        try {
            $name = $this->dump('manual');
        } catch (\RuntimeException $e) {
            report($e);

            return response()->json(['success' => false, 'message' => 'No se pudo generar el respaldo.'], 500);
        }

        return response()->json(['success' => true, 'message' => 'Respaldo generado exitosamente.', 'data' => ['name' => $name]], 201);
    }

    public function download(string $file): BinaryFileResponse
    {
        return response()->download($this->path($file));
    }

    public function destroy(string $file): JsonResponse
    {
        File::delete($this->path($file));

        return response()->json(['success' => true, 'message' => 'Respaldo eliminado exitosamente.']);
    }

    public function restore(Request $request, string $file): JsonResponse
    {
        $request->validate(['confirm' => 'required|in:RESTAURAR']);
        $path = $this->path($file);
        $db = $this->connection();

        // Respaldo de seguridad antes de sobreescribir la base: si la restauración falla, no se pierde nada.
        try {
            $safety = $this->dump('antes-de-restaurar');
        } catch (\RuntimeException $e) {
            report($e);

            return response()->json(['success' => false, 'message' => 'No se pudo crear el respaldo de seguridad. No se restauró nada.'], 500);
        }

        $result = Process::timeout(600)
            ->env($this->processEnv($db))
            ->input(File::get($path))
            ->run(['mysql', '-h', $db['host'], '-P', (string) $db['port'], '-u', $db['username'], $db['database']]);

        if ($result->failed()) {
            report(new \RuntimeException('mysql falló al restaurar: '.$result->errorOutput()));

            return response()->json([
                'success' => false,
                'message' => 'La restauración falló. La base quedó como estaba antes; respaldo de seguridad: '.$safety,
                'safety_backup' => $safety,
            ], 500);
        }

        // Una copia antigua puede no tener columnas nuevas (p. ej. sales.status): se aplican las migraciones pendientes.
        try {
            Artisan::call('migrate', ['--force' => true]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'La copia se restauró, pero falló la migración del esquema. Respaldo de seguridad: '.$safety,
                'safety_backup' => $safety,
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Base de datos restaurada y esquema actualizado. Si tu sesión dejó de funcionar, vuelve a iniciar sesión.',
            'safety_backup' => $safety,
        ]);
    }

    // Genera un volcado con mysqldump. La contraseña va en MYSQL_PWD, no en la línea de comandos.
    private function dump(string $label): string
    {
        $db = $this->connection();
        $name = sprintf('liquorsystem-%s-%s.sql', $label, now()->format('Y-m-d_His'));

        $result = Process::timeout(600)
            ->env($this->processEnv($db))
            ->run([
                'mysqldump', '--no-tablespaces', '--single-transaction', '--routines',
                '-h', $db['host'], '-P', (string) $db['port'], '-u', $db['username'], $db['database'],
            ]);

        if ($result->failed()) {
            throw new \RuntimeException('mysqldump falló: '.$result->errorOutput());
        }

        File::put($this->directory().DIRECTORY_SEPARATOR.$name, $result->output());

        return $name;
    }

    private function path(string $file): string
    {
        $path = $this->directory().DIRECTORY_SEPARATOR.$file;

        abort_unless(preg_match(self::NAME_PATTERN, $file) && File::exists($path), 404, 'Respaldo no encontrado.');

        return $path;
    }

    private function directory(): string
    {
        $dir = storage_path('app/backups');
        File::ensureDirectoryExists($dir);

        return $dir;
    }

    private function connection(): array
    {
        return config('database.connections.mysql');
    }

    // En Windows, mysqldump necesita SYSTEMROOT para inicializar Winsock (si no, error 10106). En Linux no tiene efecto.
    private function processEnv(array $db): array
    {
        return ['MYSQL_PWD' => $db['password'], 'SYSTEMROOT' => getenv('SYSTEMROOT') ?: 'C:\\Windows'];
    }
}
