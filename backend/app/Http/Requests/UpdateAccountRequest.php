<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAccountRequest extends FormRequest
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
            'is_active' => ['required', 'boolean'],
            'color' => ['nullable', Rule::in(['emerald', 'teal', 'sky', 'indigo', 'violet', 'amber', 'rose', 'slate'])],
        ];
    }
}
