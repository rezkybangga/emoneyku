<?php

namespace App\Services;

use App\Models\Category;

class DefaultCategoryProvisioner
{
    /**
     * Membuat kategori bawaan untuk pengguna baru agar siap mencatat arus kas.
     */
    public static function provisionForUser(int $userId): void
    {
        $defaults = [
            // Pemasukan
            ['name' => 'Gaji & Upah', 'type' => 'income', 'icon' => 'briefcase', 'color' => 'emerald', 'description' => 'Pendapatan gaji bulanan atau honorarium'],
            ['name' => 'Usaha & Freelance', 'type' => 'income', 'icon' => 'laptop', 'color' => 'teal', 'description' => 'Pemasukan proyek lepas atau hasil bisnis'],
            ['name' => 'Investasi & Dividen', 'type' => 'income', 'icon' => 'trending-up', 'color' => 'sky', 'description' => 'Bunga, bagi hasil, atau keuntungan investasi'],
            ['name' => 'Bonus & Hadiah', 'type' => 'income', 'icon' => 'gift', 'color' => 'amber', 'description' => 'THR, komisi, atau penerimaan lain'],

            // Pengeluaran
            ['name' => 'Makan & Minum', 'type' => 'expense', 'icon' => 'utensils', 'color' => 'rose', 'description' => 'Kebutuhan makan harian, kopi, dan belanja dapur'],
            ['name' => 'Transportasi', 'type' => 'expense', 'icon' => 'car', 'color' => 'indigo', 'description' => 'BBM, tol, parkir, dan transportasi umum'],
            ['name' => 'Tagihan & Utilitas', 'type' => 'expense', 'icon' => 'zap', 'color' => 'amber', 'description' => 'Listrik, air, internet, pulsa, dan sewa'],
            ['name' => 'Belanja Kebutuhan', 'type' => 'expense', 'icon' => 'shopping-bag', 'color' => 'violet', 'description' => 'Kebutuhan rumah tangga dan pribadi'],
            ['name' => 'Kesehatan', 'type' => 'expense', 'icon' => 'heart-pulse', 'color' => 'red', 'description' => 'Obat, klinik, dan asuransi kesehatan'],
            ['name' => 'Hiburan & Langganan', 'type' => 'expense', 'icon' => 'gamepad-2', 'color' => 'cyan', 'description' => 'Streaming, rekreasi, dan hobi'],
        ];

        $now = now();
        $rows = array_map(fn (array $item) => [
            'user_id' => $userId,
            'name' => $item['name'],
            'type' => $item['type'],
            'icon' => $item['icon'],
            'color' => $item['color'],
            'description' => $item['description'],
            'is_default' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ], $defaults);

        Category::query()->insertOrIgnore($rows);
    }
}
