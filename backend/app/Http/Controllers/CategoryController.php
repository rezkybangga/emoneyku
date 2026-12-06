<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCategoryRequest;
use App\Http\Requests\UpdateCategoryRequest;
use App\Models\Category;
use App\Models\Transaction;
use App\Services\CashflowAnalyticsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function index(Request $request): Response
    {
        $userId = $request->user()->id;

        $categories = Category::query()
            ->where('user_id', $userId)
            ->withCount(['transactions' => fn ($q) => $q->where('status', 'posted')])
            ->orderBy('type')
            ->orderBy('name')
            ->get();

        return Inertia::render('Categories/Index', [
            'categories' => $categories,
        ]);
    }

    public function store(StoreCategoryRequest $request, CashflowAnalyticsService $analytics): RedirectResponse
    {
        $userId = $request->user()->id;
        $validated = $request->validated();

        $exists = Category::query()
            ->where('user_id', $userId)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($validated['name']))])
            ->where('type', $validated['type'])
            ->exists();

        if ($exists) {
            return back()->withErrors([
                'name' => 'Kategori dengan nama dan tipe tersebut sudah ada.',
            ]);
        }

        $category = Category::create([
            'user_id' => $userId,
            'name' => trim($validated['name']),
            'type' => $validated['type'],
            'icon' => $validated['icon'] ?? 'wallet',
            'color' => $validated['color'] ?? ($validated['type'] === 'income' ? 'emerald' : 'rose'),
            'description' => $validated['description'] ?? null,
            'is_default' => false,
        ]);

        $analytics->invalidateUserCache($userId);

        return back()->with('success', "Kategori '{$category->name}' berhasil ditambahkan.");
    }

    public function update(UpdateCategoryRequest $request, Category $category, CashflowAnalyticsService $analytics): RedirectResponse
    {
        if ($category->user_id !== $request->user()->id) {
            abort(403);
        }

        $validated = $request->validated();

        $exists = Category::query()
            ->where('user_id', $request->user()->id)
            ->where('id', '!=', $category->id)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($validated['name']))])
            ->where('type', $validated['type'])
            ->exists();

        if ($exists) {
            return back()->withErrors([
                'name' => 'Kategori lain dengan nama dan tipe tersebut sudah ada.',
            ]);
        }

        $category->update([
            'name' => trim($validated['name']),
            'type' => $validated['type'],
            'icon' => $validated['icon'] ?? $category->icon,
            'color' => $validated['color'] ?? $category->color,
            'description' => $validated['description'] ?? null,
        ]);

        $analytics->invalidateUserCache($request->user()->id);

        return back()->with('success', "Kategori '{$category->name}' berhasil diperbarui.");
    }

    public function destroy(Request $request, Category $category, CashflowAnalyticsService $analytics): RedirectResponse
    {
        if ($category->user_id !== $request->user()->id) {
            abort(403);
        }

        $used = Transaction::query()
            ->where('user_id', $request->user()->id)
            ->where('category_id', $category->id)
            ->exists();

        if ($used) {
            return back()->with('error', 'Kategori masih dipakai oleh riwayat transaksi dan tidak dapat dihapus.');
        }

        $name = $category->name;
        $category->delete();
        $analytics->invalidateUserCache($request->user()->id);

        return back()->with('success', "Kategori '{$name}' berhasil dihapus.");
    }
}
