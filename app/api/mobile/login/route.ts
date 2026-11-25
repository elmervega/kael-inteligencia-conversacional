import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

// 🌟 1. EL PASE VIP (CORS HEADERS) 🌟
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// 🌟 2. LA PUERTA DEL EXPLORADOR (OPTIONS) 🌟
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email y contraseña requeridos" },
        { status: 400, headers: corsHeaders } // <-- Pase VIP añadido
      );
    }

    // 1. Buscar usuario
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
      },
    });

    if (!user) {
      console.log(`Mobile login: user not found for ${email}`);
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401, headers: corsHeaders } // <-- Pase VIP añadido
      );
    }

    if (!user.password) {
      console.log(`Mobile login: no password hash for user ${email}`);
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401, headers: corsHeaders } // <-- Pase VIP añadido
      );
    }

    console.log(`Mobile login attempt: ${email}, has password: ${!!user.password}`);

    // 2. Verificar contraseña
    let isValid = false;
    try {
      isValid = await bcrypt.compare(password, user.password);
    } catch (err) {
      console.error('bcrypt.compare error:', err);
      return NextResponse.json(
        { error: "Error al verificar contraseña" },
        { status: 500, headers: corsHeaders } // <-- Pase VIP añadido
      );
    }

    if (!isValid) {
      console.log(`Login failed: password mismatch for ${email}`);
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401, headers: corsHeaders } // <-- Pase VIP añadido
      );
    }

    // 3. Crear JWT token (30 días)
    // La tabla User solo tiene `name` (no firstName/lastName). Se derivan
    // firstName/lastName para no cambiar la respuesta que espera la app móvil.
    const fullName = user.name?.trim() || user.email;
    const [firstName = "", ...resto] = (user.name?.trim() ?? "").split(/\s+/);
    const lastName = resto.join(" ");

    const secret = new TextEncoder().encode(process.env.NEXTAUTH_SECRET!);
    const token = await new SignJWT({
      userId: user.id,
      email: user.email,
      name: fullName,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('30d')
      .sign(secret);

    // 4. Retornar token y datos del usuario (¡Con el pase VIP!)
    return NextResponse.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: fullName,
        firstName: firstName || null,
        lastName: lastName || null,
        email: user.email,
      },
    }, { 
      status: 200, 
      headers: corsHeaders // <-- ¡AQUÍ ESTÁ LA MAGIA DEL ÉXITO!
    });

  } catch (error) {
    console.error('Mobile login error:', error);
    return NextResponse.json(
      { error: "Error en el servidor" },
      { status: 500, headers: corsHeaders } // <-- Pase VIP añadido
    );
  }
}