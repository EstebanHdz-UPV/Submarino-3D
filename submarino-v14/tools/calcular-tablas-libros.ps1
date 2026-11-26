# Herramienta de cálculo y validación física para los libros de aprendizaje del simulador
# Reproduce exactamente las fórmulas de Pressure.js, HullStress.js y Stats.js

$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System;
public class PhysicsCalc {
    public static double Interp(double[] xs, double[] ys, double x) {
        if (xs == null || ys == null || xs.Length == 0 || xs.Length != ys.Length) return double.NaN;
        if (x <= xs[0]) return ys[0];
        for (int i = 1; i < xs.Length; i++) {
            if (x <= xs[i]) {
                double t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
                return ys[i - 1] + t * (ys[i] - ys[i - 1]);
            }
        }
        return ys[ys.Length - 1];
    }
}
"@

$physics = Get-Content 'data/physics.json' -Raw | ConvertFrom-Json
$materials = (Get-Content 'data/materials.json' -Raw | ConvertFrom-Json).materiales
$parts = (Get-Content 'data/parts.json' -Raw | ConvertFrom-Json).piezas

$profMar = [double[]]$physics.perfilMar.profundidadM
$densMar = [double[]]$physics.perfilMar.densidadKgM3

function DensidadAgua([double]$depthM) {
    $base = 1025.0
    $rhoProfile = [PhysicsCalc]::Interp($profMar, $densMar, [Math]::Max(0.0, $depthM))
    return $rhoProfile * ($base / 1025.0)
}

function PresionManometricaPa([double]$depthM) {
    if ($depthM -le 0) { return 0 }
    $d0 = DensidadAgua 0
    $dmid = DensidadAgua ($depthM / 2.0)
    $dh = DensidadAgua $depthM
    $avg = ($d0 + 4.0 * $dmid + $dh) / 6.0
    return $avg * $physics.gravedad * $depthM
}

function ProfundidadDesdePresion([double]$pManoPa) {
    if ($pManoPa -le 0) { return 0 }
    $lo = 0.0
    $hi = 20000.0
    if ((PresionManometricaPa $hi) -lt $pManoPa) { return $hi }
    for ($i = 0; $i -lt 50; $i++) {
        $mid = ($lo + $hi) / 2.0
        if ((PresionManometricaPa $mid) -lt $pManoPa) { $lo = $mid } else { $hi = $mid }
    }
    return ($lo + $hi) / 2.0
}

function ObtenerTablaPresiones() {
    $profundidades = @(10, 30, 50, 100, 200, 300, 500, 1000, 2000, 4000, 6500, 8000, 10000)
    $filas = foreach ($h in $profundidades) {
        $pMano = PresionManometricaPa $h
        $pAbs = $pMano + $physics.presionAtmosfericaPa
        $atmAbs = $pAbs / 101325.0
        $mpaMano = $pMano / 1e6
        $hStr = if ($h -ge 1000) { "{0:N0}" -f $h } else { "$h" }
        @($hStr, ("{0:N1}" -f $atmAbs), ("{0:N2}" -f $mpaMano))
    }
    return [PSCustomObject]@{
        columnas = @("Profundidad (m)", "Presión absoluta (atm)", "Presión manométrica (MPa)")
        filas = $filas
    }
}

function ObtenerTablaCascos() {
    $cascos = $parts | Where-Object { $_.tipo -eq 'casco' }
    $filas = foreach ($c in $cascos) {
        $r = [double]$c.radioM
        $L = if ($c.forma -eq 'esfera') { 2.0 * $r } else { [double]$c.largoM }
        $t = [double]$c.espesorM
        $forma = $c.forma

        $shellVol = if ($forma -eq 'esfera') {
            4.0 * [Math]::PI * $r * $r * $t
        } else {
            2.0 * [Math]::PI * $r * $L * $t + 2.0 * [Math]::PI * $r * $r * $t
        }

        foreach ($matId in $c.materialesPermitidos) {
            $mat = $materials | Where-Object { $_.id -eq $matId }
            if (-not $mat) { continue }

            $E = [double]$mat.moduloGPa * 1e9
            $nu = [double]$mat.poisson
            $sy = [double]$mat.limiteElasticoMPa * 1e6
            $densidad = [double]$mat.densidadKgM3
            $costoKg = [double]$mat.costoUsdKg
            $factorCosto = if ($c.factorCostoFabricacion) { [double]$c.factorCostoFabricacion } else { 3.0 }

            $hullMass = $densidad * $shellVol
            $costoTotal = $hullMass * $costoKg * $factorCosto

            $fluencia = 0.0
            $pandeo = 0.0

            if ($forma -eq 'esfera') {
                $fluencia = 2.0 * $sy * $t / $r
                $pandeo = [double]$physics.factorImperfeccionEsfera * 2.0 * $E * [Math]::Pow($t / $r, 2) / [Math]::Sqrt(3.0 * (1.0 - $nu * $nu))
            } else {
                $D = 2.0 * $r
                $fluencia = $sy * $t / $r
                $denom = [Math]::Pow(1.0 - $nu * $nu, 0.75) * ($L / $D - 0.45 * [Math]::Sqrt($t / $D))
                $pandeo = [double]$physics.factorImperfeccionCilindro * 2.42 * $E * [Math]::Pow($t / $D, 2.5) / $denom
            }

            $colapsoPa = [Math]::Min($fluencia, $pandeo)
            $modo = if ($fluencia -le $pandeo) { 'fluencia' } else { 'pandeo' }
            $colapsoM = ProfundidadDesdePresion $colapsoPa
            $disenoM = $colapsoM / [double]$physics.factorSeguridad

            @(
                $c.nombre,
                $mat.nombre,
                ("{0:N0}" -f $hullMass),
                ("{0:N0}" -f $colapsoM),
                ("{0:N0}" -f $disenoM),
                $modo,
                ("`$" + ("{0:N0}" -f $costoTotal))
            )
        }
    }
    return [PSCustomObject]@{
        columnas = @("Casco", "Material", "Masa (kg)", "Colapso (m)", "Diseño (m)", "Modo", "Costo del casco")
        filas = $filas
    }
}

Write-Output "Script de cálculo cargado exitosamente."
