<?php

use App\Http\Controllers\SeoController;
use Illuminate\Support\Facades\Route;

Route::get('/robots.txt', [SeoController::class, 'robots']);
Route::get('/sitemap.xml', [SeoController::class, 'sitemap']);

Route::get('/{section}/{slug}', [SeoController::class, 'dedicated'])
    ->where('section', 'guides|areas|marketplace|traders|deals|events|travel|community|benefits|updates|rights');

Route::get('/', [SeoController::class, 'spa']);
Route::fallback([SeoController::class, 'spa']);
