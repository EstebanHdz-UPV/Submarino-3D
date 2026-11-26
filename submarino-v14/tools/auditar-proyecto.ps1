# Script de auditoria integral minucioso v2

Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "         AUDITORIA INTEGRAL SUBMARINO-V12 (V2)" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Yellow

$inconsistencias = [System.Collections.Generic.List[string]]::new()
$mejoras = [System.Collections.Generic.List[string]]::new()

# ----------------------------------------------------
# 1. ARCHIVOS JS E IMPORTACIONES
# ----------------------------------------------------
Write-Host "`n--- 1. MODULOS JS E IMPORTACIONES ---" -ForegroundColor Cyan
$jsFiles = Get-ChildItem -Path src -Filter *.js -Recurse
$brokenImports = 0
foreach ($file in $jsFiles) {
    $content = [System.IO.File]::ReadAllText($file.FullName)
    $matches = [regex]::Matches($content, 'import\s+(?:[^;]+?\s+from\s+)?["'']([^"'']+)["'']')
    foreach ($m in $matches) {
        $importPath = $m.Groups[1].Value
        if ($importPath.StartsWith(".")) {
            $resolved = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($file.DirectoryName, $importPath))
            if (-not (Test-Path $resolved)) {
                $brokenImports++
                $relFile = $file.FullName.Replace((Get-Location).Path + "\", "")
                $inconsistencias.Add("Importacion rota en $relFile : '$importPath' no existe.")
                Write-Host "  [ERROR] $relFile -> $importPath" -ForegroundColor Red
            }
        }
    }
}
Write-Host "Total archivos JS: $($jsFiles.Count). Importaciones rotas: $brokenImports"

# ----------------------------------------------------
# 2. SLOTS, PIEZAS Y REGLAS DE ENSAMBLAJE
# ----------------------------------------------------
Write-Host "`n--- 2. SLOTS, PIEZAS Y ENSAMBLAJE ---" -ForegroundColor Cyan
$partsRaw = Get-Content data/parts.json -Raw | ConvertFrom-Json
$parts = $partsRaw.piezas
$partTypesDeclared = $partsRaw.tipos

$rulesRaw = Get-Content data/assembly-rules.json -Raw | ConvertFrom-Json
$slots = $rulesRaw.slots
$slotIds = $slots | ForEach-Object { $_.id }
$partIds = $parts | ForEach-Object { $_.id }
$partTypes = $parts | ForEach-Object { $_.tipo } | Select-Object -Unique

Write-Host "Total piezas: $($parts.Count)"
Write-Host "Tipos declarados en parts.json: $($partTypesDeclared.Count)"
Write-Host "Tipos reales en piezas: $($partTypes.Count)"
Write-Host "Total slots en assembly-rules.json: $($slots.Count)"

# Verificar piezas por tipo
$slotsObligatorios = $slots | Where-Object { $_.obligatorio -eq $true }
$slotsOpcionales = $slots | Where-Object { $_.obligatorio -ne $true }
Write-Host "Slots obligatorios: $($slotsObligatorios.Count) ($($slotsObligatorios.id -join ', '))"
Write-Host "Slots opcionales: $($slotsOpcionales.Count) ($($slotsOpcionales.id -join ', '))"

foreach ($s in $slots) {
    $matching = $parts | Where-Object { $_.tipo -eq $s.tipo }
    if ($matching.Count -eq 0) {
        $inconsistencias.Add("Slot '$($s.id)' (tipo '$($s.tipo)') no tiene ninguna pieza disponible en parts.json")
    }
}

# ----------------------------------------------------
# 3. DISEÑOS GUARDADOS
# ----------------------------------------------------
Write-Host "`n--- 3. DISEÑOS EN data/designs/ ---" -ForegroundColor Cyan
$designFiles = Get-ChildItem -Path data/designs -Filter *.json
foreach ($df in $designFiles) {
    $design = Get-Content $df.FullName -Raw | ConvertFrom-Json
    $dProps = $design.piezas | Get-Member -MemberType NoteProperty
    Write-Host "Diseño: $($df.Name) (Slots configurados: $($dProps.Count))"
    
    # Comprobar si faltan slots obligatorios
    foreach ($so in $slotsObligatorios) {
        $found = $false
        foreach ($p in $dProps) {
            if ($p.Name -eq $so.id -and $design.piezas.$($p.Name).partId) {
                $found = $true
                break
            }
        }
        if (-not $found) {
            $mejoras.Add("Diseño $($df.Name) no tiene configurado el slot obligatorio '$($so.id)'")
        }
    }

    foreach ($p in $dProps) {
        $slotName = $p.Name
        $slotObj = $design.piezas.$slotName
        $piezaId = $slotObj.partId
        $matId = $slotObj.materialId

        if ($slotIds -notcontains $slotName) {
            $inconsistencias.Add("Diseño $($df.Name) tiene slot desconocido: '$slotName'")
            Write-Host "  [ERROR] Slot desconocido '$slotName'" -ForegroundColor Red
        }
        if ($piezaId -and ($partIds -notcontains $piezaId)) {
            $inconsistencias.Add("Diseño $($df.Name) referencia pieza inexistente: '$piezaId' en slot '$slotName'")
            Write-Host "  [ERROR] Pieza inexistente '$piezaId' en slot '$slotName'" -ForegroundColor Red
        }
    }
}

# ----------------------------------------------------
# 4. MATERIALES Y CONSTANTES FÍSICAS
# ----------------------------------------------------
Write-Host "`n--- 4. MATERIALES Y FÍSICA ---" -ForegroundColor Cyan
$matJson = Get-Content data/materials.json -Raw | ConvertFrom-Json
$physicsJson = Get-Content data/physics.json -Raw | ConvertFrom-Json
Write-Host "Materiales en materials.json: $($matJson.materiales.Count)"
foreach ($m in $matJson.materiales) {
    Write-Host " - $($m.id): $($m.nombre) (rho=$($m.densidadKgM3), Sy=$($m.limiteElasticoMPa), E=$($m.moduloGPa), nu=$($m.poisson))"
}

# ----------------------------------------------------
# 5. ESCENARIOS Y PRUEBAS
# ----------------------------------------------------
Write-Host "`n--- 5. ESCENARIOS ---" -ForegroundColor Cyan
$scenariosJson = Get-Content data/scenarios.json -Raw | ConvertFrom-Json
Write-Host "Escenarios en scenarios.json: $($scenariosJson.escenarios.Count)"
foreach ($sc in $scenariosJson.escenarios) {
    Write-Host " - $($sc.id): $($sc.nombre) (Fondo=$($sc.condiciones.profundidadFondo)m, Obj=$($sc.condiciones.profundidadObjetivo)m, Criterios=$($sc.criterios.Count))"
}

# ----------------------------------------------------
# 6. MANIFEST VS OBJETIVOS VS RUTAS
# ----------------------------------------------------
Write-Host "`n--- 6. MANIFEST, OBJETIVOS Y METADATOS ---" -ForegroundColor Cyan
$manifest = Get-Content manifest.json -Raw | ConvertFrom-Json
$objJson = Get-Content data/objectives.json -Raw | ConvertFrom-Json

Write-Host "Manifest version: $($manifest.version)"
Write-Host "Manifest exampleDesign: $($manifest.data.exampleDesign) (Existe: $(Test-Path $manifest.data.exampleDesign))"
if (-not (Test-Path $manifest.data.exampleDesign)) {
    $inconsistencias.Add("Manifest exampleDesign apunta a '$($manifest.data.exampleDesign)' y no existe.")
}

$dataProps = $manifest.data | Get-Member -MemberType NoteProperty
foreach ($dp in $dataProps) {
    $path = $manifest.data.$($dp.Name)
    if (-not (Test-Path $path)) {
        $inconsistencias.Add("Manifest data.$($dp.Name) apunta a '$path' que no existe.")
    }
}

$docProps = $manifest.docs | Get-Member -MemberType NoteProperty
foreach ($dp in $docProps) {
    $path = $manifest.docs.$($dp.Name)
    if (-not (Test-Path $path)) {
        $inconsistencias.Add("Manifest docs.$($dp.Name) apunta a '$path' que no existe.")
    }
}

# ----------------------------------------------------
# 7. DOCUMENTACIÓN OBSOLETA
# ----------------------------------------------------
Write-Host "`n--- 7. AUDITORÍA DE DOCUMENTACIÓN ---" -ForegroundColor Cyan
$docFiles = Get-ChildItem -Path docs -Filter *.md -Recurse
$docFiles += Get-Item README.md

foreach ($df in $docFiles) {
    $rel = $df.FullName.Replace((Get-Location).Path + "\", "")
    $dText = [System.IO.File]::ReadAllText($df.FullName)
    
    if ($dText -match '\b11\s+puntos\s+de\s+montaje\b' -or $dText -match '\b11\s+slots\b') {
        $inconsistencias.Add("Documento $rel menciona '11 puntos de montaje/slots' (debe ser 20).")
    }
    if ($dText -match '\b29\+\s+piezas\b' -or $dText -match '\b29\s+piezas\b') {
        $inconsistencias.Add("Documento $rel menciona '29 piezas' (debe ser 128).")
    }
    if ($dText -match '\b7\s+escenarios\b') {
        $inconsistencias.Add("Documento $rel menciona '7 escenarios' (debe ser 8).")
    }
}

# ----------------------------------------------------
# 8. JAVASCRIPT HARDCODING DE SLOTS Y PIEZAS
# ----------------------------------------------------
Write-Host "`n--- 8. AUDITORÍA DE JS (Hardcoding de slots o conteos) ---" -ForegroundColor Cyan
foreach ($f in $jsFiles) {
    $rel = $f.FullName.Replace((Get-Location).Path + "\", "")
    $code = [System.IO.File]::ReadAllText($f.FullName)
    if ($code -match 'puntosMontaje\s*===?\s*11' -or $code -match 'slots\.length\s*===?\s*11' -or $code -match 'slotsColocados\s*===\s*11') {
        $inconsistencias.Add("Código $rel valida slots con 11 fijos en vez de 20 o dinámico.")
        Write-Host "  [WARN JS] $rel tiene validación hardcodeada de 11 slots" -ForegroundColor Yellow
    }
}

# ----------------------------------------------------
# 9. RESUMEN
# ----------------------------------------------------
Write-Host "`n==========================================================" -ForegroundColor Yellow
Write-Host "INCONSISTENCIAS DETECTADAS: $($inconsistencias.Count)" -ForegroundColor $(if ($inconsistencias.Count -gt 0) { "Red" } else { "Green" })
Write-Host "OPORTUNIDADES DE MEJORA: $($mejoras.Count)" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Yellow

foreach ($inc in $inconsistencias) {
    Write-Host " [INCONSISTENCIA] $inc" -ForegroundColor Red
}

foreach ($m in $mejoras) {
    Write-Host " [MEJORA] $m" -ForegroundColor Yellow
}
