<?php

namespace App\Http\Controllers;

use App\Models\category as Category;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function store(Request $request)
    {
        $request->merge(['name' => trim((string) $request->input('name'))]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('categories', 'name')->where('shop_id', $request->user()->shop_id)],
        ]);

        $category = Category::create([
            'shop_id' => $request->user()->shop_id,
            'name' => trim($data['name']),
        ]);

        return $request->expectsJson()
            ? response()->json(['category' => ['id' => $category->id, 'name' => $category->name]], 201)
            : back()->with('createdCategory', ['id' => $category->id, 'name' => $category->name]);
    }
}
