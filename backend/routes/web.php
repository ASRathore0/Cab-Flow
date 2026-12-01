<?php

use Illuminate\Support\Facades\Route;

$serveSpaOrWelcome = function () {
    $spaIndex = public_path('index.html');
    if (file_exists($spaIndex)) {
        return response()->file($spaIndex);
    }
    return view('welcome');
};

Route::get('/', $serveSpaOrWelcome);

Route::get('/{any}', $serveSpaOrWelcome)->where('any', '^(?!api|sanctum|up).*$');
