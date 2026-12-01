from sqlalchemy.orm import Session

from .exceptions import (
    CategoryHasProductsError,
    CategoryNotFoundError,
    InsufficientStockError,
    MovementNotFoundError,
    ProductInactiveError,
    ProductNotFoundError,
)
from .models import Category, Movement, MovementType, Product
from .schemas import CategoryCreate, MovementCreate, ProductCreate, ProductUpdate


#------------REGRA DE ESTOQUE-------------
def update_stock(movement: Movement | MovementCreate, product: Product, reverse: bool = False) -> None:
    quantity = movement.quantity
    
    if movement.type == MovementType.IN:
        quantity = -quantity if reverse else quantity
    
    elif movement.type == MovementType.OUT:
        quantity = quantity if reverse else -quantity
        
    if product.stock_quantity + quantity < 0:
        raise InsufficientStockError()
    
    product.stock_quantity += quantity
      
#-----------CRUD--------------

#-----------CATEGORY-----------
#-----------CREATE ------------
def create_category(db: Session, category: CategoryCreate) -> Category:
    new_category = Category(name=category.name)
    
    db.add(new_category)
    db.commit()
    db.refresh(new_category)
        
    return new_category

#-----------READ------------
#----Lê todos os ID
def get_categories(db: Session) -> list[Category]:
    return db.query(Category).order_by(Category.id.asc()).all()

#---Lê somente um ID
def get_category_by_id(db: Session, category_id: int) -> Category | None:
    return db.query(Category).filter(Category.id == category_id).first()

#-----------UPDATE------------
def update_category(db: Session, category_id: int, category: CategoryCreate) -> Category:
    up_category = db.query(Category).filter(Category.id == category_id).first()
    
    if not up_category:
        raise CategoryNotFoundError()
    
    up_category.name = category.name
    db.commit()
    db.refresh(up_category)
    return up_category
    

#-----------DELETE------------
def delete_category(db: Session, category_id: int) -> Category:
    del_category = db.query(Category).filter(Category.id == category_id).first()
    
    if not del_category:
        raise CategoryNotFoundError()
    
    # Inclui produtos inativos (soft delete) para preservar integridade referencial do histórico
    if del_category.products:
        raise CategoryHasProductsError()
    
    db.delete(del_category)
    db.commit()
    
    return del_category


#-----------PRODUCTS-----------
#-----------CREATE ------------
def new_product(db: Session, product: ProductCreate) -> Product:
    category = db.query(Category).filter(Category.id == product.category_id).first()
    
    if not category:
        raise CategoryNotFoundError()
    
    created_product = Product(
        name=product.name,
        price=product.price,
        stock_quantity=product.stock_quantity,
        category_id=product.category_id,
    )
    
    db.add(created_product)
    db.commit()
    db.refresh(created_product)
        
    return created_product

#-----------READ------------
#---- todos os produtos
def get_products(db: Session) -> list[Product]:
    return db.query(Product).filter(Product.active.is_(True)).order_by(Product.id.asc()).all()

#--- um unico produto
def get_product_by_id(db: Session, product_id: int) -> Product | None:
    return db.query(Product).filter(Product.id == product_id, Product.active.is_(True)).first()

#-----------UPDATE------------
def update_product(db: Session, product_id: int, product: ProductUpdate) -> Product:
    up_product = db.query(Product).filter(Product.id == product_id, Product.active.is_(True)).first()

    if not up_product:
        raise ProductNotFoundError()

    category = db.query(Category).filter(Category.id == product.category_id).first()

    if not category:
        raise CategoryNotFoundError()

    up_product.name = product.name
    up_product.price = product.price
    up_product.category_id = product.category_id
    db.commit()
    db.refresh(up_product)
    return up_product
   
#-----------DELETE------------
def delete_product(db: Session, product_id: int) -> Product:
    deleted_product = db.query(Product).filter(Product.id == product_id, Product.active.is_(True)).first()
    
    if not deleted_product:
        raise ProductNotFoundError()
    
    deleted_product.active = False
    db.commit()
        
    return deleted_product


#-----------MOVEMENTS-----------
#-----------CREATE ------------
def create_movement(db: Session, movement: MovementCreate) -> Movement:
    try:
        product = db.query(Product).with_for_update().filter(Product.id == movement.product_id).first()

        if not product:
            raise ProductNotFoundError()

        if not product.active:
            raise ProductInactiveError()

        update_stock(movement, product)

        new_movement = Movement(
            product_id=movement.product_id,
            type=movement.type,
            quantity=movement.quantity,
        )

        db.add(new_movement)
        db.commit()
        db.refresh(new_movement)

        return new_movement

    except Exception:
        db.rollback()
        raise


#-----------READ ------------
def get_movements(db: Session) -> list[Movement]:
    return db.query(Movement).order_by(Movement.id.asc()).all()

def get_movement_by_id(db: Session, movement_id: int) -> Movement | None:
    return db.query(Movement).filter(Movement.id == movement_id).first()

#-----------DELETE ------------
def delete_movement(db: Session, movement_id: int) -> Movement:
    try:
        deleted_movement = db.query(Movement).with_for_update().filter(Movement.id == movement_id).first()
        
        if not deleted_movement:
            raise MovementNotFoundError()
        
        product = db.query(Product).with_for_update().filter(Product.id == deleted_movement.product_id).first()
            
        if not product:
            raise ProductNotFoundError()

        if not product.active:
            raise ProductInactiveError()
    
        update_stock(deleted_movement, product, reverse=True)
            
        db.delete(deleted_movement)
        db.commit()
                
        return deleted_movement
    except Exception:
        db.rollback()
        raise
