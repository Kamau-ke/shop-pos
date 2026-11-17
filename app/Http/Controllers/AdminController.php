<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class AdminController extends Controller
{
    //

    public function index(){
        return inertia('AdminPage');
    }

    
    public function createUser(){
        return inertia('CreateUser');
    }

    public function storeUser(Request $request){
        // Logic for storing user
    }

    public function createCategory(){
        return inertia('CreateCategory');
    }

    public function createProduct(){
        return inertia('CreateProduct');
    }

    public function storeProduct(Request $request){
        // Logic for storing product


    }

    public function showProducts(){
        return inertia('ShowProducts');
    }
}
