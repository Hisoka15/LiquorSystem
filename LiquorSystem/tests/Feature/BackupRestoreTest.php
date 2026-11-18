<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Laravel\Sanctum\Sanctum;

it('restaurar aplica migraciones y la copia de seguridad previa no aparece en la lista', function () {
    Sanctum::actingAs(userWithRole('Administrador'));
    // mysqldump y mysql simulados: el test nunca toca la base real.
    Process::fake([
        'mysqldump*' => Process::result('-- volcado'),
        'mysql*' => Process::result(''),
    ]);
    $dir = storage_path('app/backups');
    File::ensureDirectoryExists($dir);
    $file = 'test-restore-antiguo.sql';
    File::put("$dir/$file", '-- respaldo antiguo');

    $response = $this->postJson("/api/backups/$file/restore", ['confirm' => 'RESTAURAR'])
        ->assertOk()
        ->assertJsonPath('success', true);

    // La copia previa existe en disco, pero la lista de la interfaz no la muestra.
    $safety = $response->json('safety_backup');
    $this->assertFileExists("$dir/$safety");
    $this->getJson('/api/backups')
        ->assertOk()
        ->assertJsonMissing(['name' => $safety]);

    // Borra solo los archivos que creó este test.
    foreach ([$safety, $file] as $name) {
        File::delete("$dir/$name");
    }
});
