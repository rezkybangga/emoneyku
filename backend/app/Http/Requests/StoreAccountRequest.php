<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAccountRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', Rule::in(['bank', 'ewallet', 'cash', 'card', 'investment'])],
            'institution' => ['nullable', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:64'],
            'initial_balance' => ['nullable', 'integer', 'min:0', 'max:999999999999'],
            'color' => ['nullable', Rule::in(['emerald', 'teal', 'sky', 'indigo', 'violet', 'amber', 'rose', 'slate'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama rekening wajib diisi.',
            'type.required' => 'Jenis rekening wajib dipilih.',
            'initial_balance.min' => 'Saldo awal tidak boleh kurang dari 0.',
        ];
    }
}
