<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTransactionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::in(['income', 'expense', 'transfer'])],
            'account_id' => ['required', 'integer', 'exists:accounts,id'],
            'to_account_id' => [
                'nullable',
                'required_if:type,transfer',
                'different:account_id',
                'integer',
                'exists:accounts,id',
            ],
            'category_id' => [
                'nullable',
                'required_unless:type,transfer',
                'integer',
                'exists:categories,id',
            ],
            'amount' => ['required', 'integer', 'min:1', 'max:999999999999'],
            'description' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'transaction_date' => ['required', 'date_format:Y-m-d'],
            'idempotency_key' => ['nullable', 'string', 'max:128'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'account_id.required' => 'Rekening wajib dipilih.',
            'to_account_id.required_if' => 'Rekening tujuan wajib dipilih untuk transfer.',
            'to_account_id.different' => 'Rekening tujuan harus berbeda dari rekening sumber.',
            'category_id.required_unless' => 'Kategori wajib dipilih untuk pemasukan atau pengeluaran.',
            'amount.required' => 'Nominal transaksi wajib diisi.',
            'amount.min' => 'Nominal transaksi minimal Rp 1.',
            'description.required' => 'Keterangan transaksi wajib diisi.',
            'transaction_date.required' => 'Tanggal transaksi wajib diisi.',
        ];
    }
}
